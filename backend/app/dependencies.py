from functools import lru_cache

from app.core.config import get_settings
from app.providers.ai.gemini_provider import GeminiAiProvider
from app.providers.metrics.psutil_provider import PsutilMetricsProvider
from app.repositories.alert_repository import AlertRepository
from app.repositories.history_repository import MetricsHistoryRepository
from app.services.ai_service import AiDiagnosticsService
from app.services.alert_service import AlertService
from app.services.metrics_service import MetricsService


@lru_cache
def get_alert_repository() -> AlertRepository:
    settings = get_settings()
    return AlertRepository(database_url=settings.database_url)


@lru_cache
def get_history_repository() -> MetricsHistoryRepository:
    settings = get_settings()
    return MetricsHistoryRepository(
        database_url=settings.database_url,
        history_limit=settings.metrics_history_limit,
    )


@lru_cache
def get_metrics_provider() -> PsutilMetricsProvider:
    return PsutilMetricsProvider()


@lru_cache
def get_alert_service() -> AlertService:
    return AlertService(get_alert_repository())


@lru_cache
def get_metrics_service() -> MetricsService:
    return MetricsService(get_metrics_provider(), get_history_repository(), get_alert_service())


@lru_cache
def get_ai_service() -> AiDiagnosticsService:
    settings = get_settings()
    provider = GeminiAiProvider(api_key=settings.gemini_api_key, model_name=settings.gemini_model)
    return AiDiagnosticsService(provider)
