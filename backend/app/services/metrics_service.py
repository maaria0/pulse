from app.domain.models import ProcessInfo, StreamPayload, SystemInfo, SystemMetrics
from app.providers.metrics.base import MetricsProvider
from app.repositories.history_repository import MetricsHistoryRepository
from app.services.alert_service import AlertService


class MetricsService:
    def __init__(
        self,
        provider: MetricsProvider,
        history_repository: MetricsHistoryRepository,
        alert_service: AlertService,
    ) -> None:
        self.provider = provider
        self.history_repository = history_repository
        self.alert_service = alert_service

    def system_info(self) -> SystemInfo:
        return self.provider.get_system_info()

    def current_metrics(self) -> SystemMetrics:
        metrics = self.provider.get_system_metrics()
        self.history_repository.add(metrics)
        self.alert_service.evaluate(metrics)
        return metrics

    def processes(self) -> list[ProcessInfo]:
        return self.provider.get_processes()

    def snapshot(self) -> StreamPayload:
        metrics = self.current_metrics()
        processes = self.processes()
        return StreamPayload(
            system=self.system_info(),
            metrics=metrics,
            processes=processes[:50],
            active_alerts=self.alert_service.active(),
            alert_thresholds=self.alert_service.thresholds(),
            history=self.history_repository.list(),
            meta={
                "history_storage": self.history_repository.storage_mode,
                "process_count": len(processes),
            },
        )
