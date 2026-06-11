import json
import logging

from app.domain.models import AiDiagnosticsRequest, AiDiagnosticsResponse, RiskLevel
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
            response = await self.model.generate_content_async(prompt)
            text = response.text.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
            return AiDiagnosticsResponse.model_validate_json(text)
        except Exception:
            logger.exception("Gemini analysis failed; returning deterministic fallback")
            return self._local_fallback(request)

    def _build_prompt(self, request: AiDiagnosticsRequest) -> str:
        payload = request.model_dump(mode="json")
        return (
            "You are Pulse, a production system diagnostics assistant. "
            "Analyze the telemetry and return strict JSON with keys: summary, likely_causes, "
            "recommendations, risk_level. risk_level must be one of low, medium, high, critical.\n\n"
            f"Telemetry:\n{json.dumps(payload, indent=2)}"
        )

    @staticmethod
    def _local_fallback(request: AiDiagnosticsRequest) -> AiDiagnosticsResponse:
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

        if not causes:
            causes.append("No threshold breaches were detected in the current sample.")
            recommendations.append("Continue monitoring trends and investigate any sustained upward drift.")

        top = request.top_processes[:3]
        if top:
            causes.append("Top observed processes: " + ", ".join(f"{p.name}({p.pid})" for p in top))

        return AiDiagnosticsResponse(
            summary="Pulse generated a local diagnostic because Gemini is not configured or failed.",
            likely_causes=causes,
            recommendations=recommendations,
            risk_level=risk,
        )
