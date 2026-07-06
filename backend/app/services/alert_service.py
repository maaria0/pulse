from datetime import datetime
from uuid import uuid4

from app.domain.models import Alert, AlertSeverity, AlertThresholdUpdate, AlertThresholds, SystemMetrics
from app.repositories.alert_repository import AlertRepository


class AlertService:
    def __init__(self, repository: AlertRepository) -> None:
        self.repository = repository
        self._thresholds = repository.thresholds()

    def evaluate(self, metrics: SystemMetrics) -> list[Alert]:
        checks = {
            "cpu": (metrics.cpu.usage_percent, self._thresholds.cpu),
            "memory": (metrics.memory.usage_percent, self._thresholds.memory),
            "disk": (metrics.disk.usage_percent, self._thresholds.disk),
        }
        for metric, (value, threshold) in checks.items():
            existing = self.repository.active_for_metric(metric)
            if value > threshold:
                if existing:
                    existing.value = value
                    existing.threshold = threshold
                    existing.message = f"{metric.upper()} usage is {value:.1f}%"
                    self.repository.update(existing)
                else:
                    self.repository.add(
                        Alert(
                            id=f"{metric}-{uuid4()}",
                            metric=metric,
                            message=f"{metric.upper()} usage is {value:.1f}%",
                            severity=AlertSeverity.critical,
                            value=value,
                            threshold=threshold,
                            created_at=datetime.utcnow(),
                        )
                    )
            elif existing and existing.active:
                existing.resolved_at = datetime.utcnow()
                existing.value = value
                self.repository.update(existing)
                self.repository.resolve_metric(metric, existing.resolved_at)
        return self.repository.active()

    def active(self) -> list[Alert]:
        return self.repository.active()

    def history(self) -> list[Alert]:
        return self.repository.list()

    def thresholds(self) -> AlertThresholds:
        return self._thresholds

    def update_thresholds(self, update: AlertThresholdUpdate) -> AlertThresholds:
        data = self._thresholds.model_dump()
        patch = update.model_dump(exclude_unset=True, exclude_none=True)
        self._thresholds = AlertThresholds(**{**data, **patch})
        self.repository.update_thresholds(self._thresholds)
        return self._thresholds
