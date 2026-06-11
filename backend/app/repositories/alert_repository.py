from app.domain.models import Alert


class AlertRepository:
    def __init__(self) -> None:
        self._alerts: list[Alert] = []
        self._active_by_metric: dict[str, Alert] = {}

    def add(self, alert: Alert) -> None:
        self._alerts.append(alert)
        self._active_by_metric[alert.metric] = alert

    def active_for_metric(self, metric: str) -> Alert | None:
        return self._active_by_metric.get(metric)

    def list(self) -> list[Alert]:
        return sorted(self._alerts, key=lambda item: item.created_at, reverse=True)

    def active(self) -> list[Alert]:
        return sorted(self._active_by_metric.values(), key=lambda item: item.created_at, reverse=True)

    def resolve_metric(self, metric: str) -> None:
        self._active_by_metric.pop(metric, None)
