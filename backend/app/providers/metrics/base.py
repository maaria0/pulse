from abc import ABC, abstractmethod

from app.domain.models import DiskMetrics, NetworkStats, ProcessInfo, SystemInfo, SystemMetrics


class MetricsProvider(ABC):
    @abstractmethod
    def get_system_info(self) -> SystemInfo:
        raise NotImplementedError

    @abstractmethod
    def get_system_metrics(self) -> SystemMetrics:
        raise NotImplementedError

    @abstractmethod
    def get_processes(self) -> list[ProcessInfo]:
        raise NotImplementedError

    @abstractmethod
    def get_network_stats(self) -> NetworkStats:
        raise NotImplementedError

    @abstractmethod
    def get_disk_stats(self) -> DiskMetrics:
        raise NotImplementedError

