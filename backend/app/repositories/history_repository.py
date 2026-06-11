from collections import deque

from app.domain.models import HistoryPoint, SystemMetrics


class MetricsHistoryRepository:
    def __init__(self, max_seconds: int = 600) -> None:
        self._points: deque[HistoryPoint] = deque(maxlen=max_seconds)

    def add(self, metrics: SystemMetrics) -> HistoryPoint:
        point = HistoryPoint(
            timestamp=metrics.timestamp,
            cpu_percent=metrics.cpu.usage_percent,
            memory_percent=metrics.memory.usage_percent,
            disk_percent=metrics.disk.usage_percent,
            network_sent_per_sec=metrics.network.sent_per_sec,
            network_recv_per_sec=metrics.network.recv_per_sec,
        )
        self._points.append(point)
        return point

    def list(self) -> list[HistoryPoint]:
        return list(self._points)

