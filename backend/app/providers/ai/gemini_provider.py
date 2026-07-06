import json
import logging

from app.domain.models import (
    AiDiagnosticsRequest,
    AiDiagnosticsResponse,
    AiQuestionRequest,
    AiQuestionResponse,
    RiskLevel,
)
from app.providers.ai.base import AiProvider

logger = logging.getLogger(__name__)


class GeminiAiProvider(AiProvider):
    def __init__(self, api_key: str | None, model_name: str) -> None:
        self.api_key = api_key
        self.model_name = model_name
        if api_key:
            import google.generativeai as genai

            genai.configure(api_key=api_key)
            self.model = genai.GenerativeModel(model_name)
        else:
            self.model = None

    async def analyze(self, request: AiDiagnosticsRequest) -> AiDiagnosticsResponse:
        if not self.model:
            return self._local_fallback(request)

        prompt = self._build_prompt(request)
        try:
            response = await self.model.generate_content_async(
                prompt, generation_config={"max_output_tokens": 700}
            )
            text = response.text.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
            return AiDiagnosticsResponse.model_validate_json(text)
        except Exception:
            logger.exception("Gemini analysis failed; returning deterministic fallback")
            return self._local_fallback(request)

    async def ask(self, request: AiQuestionRequest) -> AiQuestionResponse:
        if not self.model:
            return self._ask_fallback(request)

        prompt = self._build_question_prompt(request)
        try:
            response = await self.model.generate_content_async(
                prompt, generation_config={"max_output_tokens": 200}
            )
            return AiQuestionResponse(answer=response.text.strip())
        except Exception:
            logger.exception("Gemini question failed; returning deterministic fallback")
            return self._ask_fallback(request)

    def _build_question_prompt(self, request: AiQuestionRequest) -> str:
        payload = request.model_dump(mode="json", exclude={"question"})
        return (
            "You are Pulse, a system diagnostics assistant. A user is looking at a live dashboard "
            "and has asked a specific question about their system. Answer their question directly, "
            "grounded in the telemetry below - reference actual figures and specific processes where "
            "relevant instead of speaking generically. `history` is a trailing window of samples, "
            "oldest first, ending at the current snapshot, so use it to reason about trends where "
            "relevant to the question.\n\n"
            "Formatting rules, follow exactly: reply in at most 2 short sentences. Plain conversational "
            "text only - no markdown, no **bold**, no bullet points, no headers, no code blocks.\n\n"
            f"Question: {request.question}\n\n"
            f"Telemetry:\n{json.dumps(payload, indent=2)}"
        )

    @staticmethod
    def _ask_fallback(request: AiQuestionRequest) -> AiQuestionResponse:
        return AiQuestionResponse(
            answer=(
                "Pulse can't generate a grounded answer to free-form questions without Gemini "
                "configured. Set GEMINI_API_KEY in the backend .env to enable this, or use "
                '"Analyze system" for a rule-based diagnostic instead.'
            )
        )

    def _build_prompt(self, request: AiDiagnosticsRequest) -> str:
        payload = request.model_dump(mode="json")
        return (
            "You are Pulse, a production system diagnostics assistant. "
            "You are given `current_metrics` (a single point-in-time snapshot) and `history` "
            "(a trailing window of samples, oldest first, ending at the current snapshot). "
            "Do not just restate the current snapshot values - use the history to reason about "
            "trend: is each metric sustained, worsening, improving, or a transient spike? A metric "
            "that is climbing steadily is a stronger signal than one that is high but flat. Prefer "
            "causes and recommendations that a reader could not already tell from glancing at the "
            "current numbers alone.\n\n"
            "Formatting rules, follow exactly: this will be displayed as plain text on a dashboard, "
            "not rendered as markdown, so never use **bold**, backticks, bullet characters, or headers "
            "anywhere in the output. `summary` must be at most 2 short plain sentences. `likely_causes` "
            "and `recommendations` must each have at most 3 entries, and each entry must be one short "
            "plain sentence (max ~20 words) with no bolded lead-in label - state the point directly.\n\n"
            "Return strict JSON with keys: summary, likely_causes, recommendations, risk_level. "
            "risk_level must be one of low, medium, high, critical.\n\n"
            f"Telemetry:\n{json.dumps(payload, indent=2)}"
        )

    _RISK_ORDER = {RiskLevel.low: 0, RiskLevel.medium: 1, RiskLevel.high: 2, RiskLevel.critical: 3}

    @classmethod
    def _max_risk(cls, a: RiskLevel, b: RiskLevel) -> RiskLevel:
        return a if cls._RISK_ORDER[a] >= cls._RISK_ORDER[b] else b

    @staticmethod
    def _trend_signals(history: list) -> list[tuple[str, float, float, float]]:
        """Compare the oldest vs. newest retained sample for each metric.

        Returns (label, first_value, last_value, delta) tuples, sorted by the
        largest absolute movement first, for metrics that moved at least 10 points.
        """
        if len(history) < 2:
            return []
        first, last = history[0], history[-1]
        candidates = [
            ("CPU", first.cpu_percent, last.cpu_percent),
            ("Memory", first.memory_percent, last.memory_percent),
            ("Disk", first.disk_percent, last.disk_percent),
        ]
        signals = [(label, f, l, l - f) for label, f, l in candidates if abs(l - f) >= 10]
        signals.sort(key=lambda item: abs(item[3]), reverse=True)
        return signals

    @classmethod
    def _local_fallback(cls, request: AiDiagnosticsRequest) -> AiDiagnosticsResponse:
        metrics = request.current_metrics
        causes: list[str] = []
        recommendations: list[str] = []
        risk = RiskLevel.low

        if metrics.cpu.usage_percent > 90:
            causes.append("CPU saturation is above the configured 90% threshold.")
            recommendations.append("Inspect top CPU processes and consider stopping runaway workloads.")
            risk = RiskLevel.high
        if metrics.memory.usage_percent > 90:
            causes.append("Memory pressure is above the configured 90% threshold.")
            recommendations.append("Review memory-heavy processes and check for leaks or oversized caches.")
            risk = RiskLevel.high
        if metrics.disk.usage_percent > 90:
            causes.append("Disk usage is above the configured 90% threshold.")
            recommendations.append("Free disk space, rotate logs, or expand the affected volume.")
            risk = RiskLevel.high

        trend_signals = cls._trend_signals(request.history)
        for label, first_value, last_value, delta in trend_signals:
            direction = "risen" if delta > 0 else "dropped"
            causes.append(
                f"{label} usage has {direction} {abs(delta):.1f} points over the retained history "
                f"window ({first_value:.1f}% -> {last_value:.1f}%), not just a single high reading."
            )
            if delta > 0:
                recommendations.append(
                    f"{label} is trending upward rather than flat - watch whether it keeps climbing "
                    f"before it crosses an alert threshold."
                )
                if delta >= 20:
                    risk = cls._max_risk(risk, RiskLevel.medium)

        if not causes:
            causes.append("No threshold breaches or notable trends were detected in the retained history window.")
            recommendations.append("Continue monitoring; nothing in the current sample or recent trend stands out.")

        top = request.top_processes[:3]
        if top:
            causes.append("Top observed processes: " + ", ".join(f"{p.name}({p.pid})" for p in top))

        return AiDiagnosticsResponse(
            summary="Pulse generated a local diagnostic because Gemini is not configured or failed.",
            likely_causes=causes,
            recommendations=recommendations,
            risk_level=risk,
        )
