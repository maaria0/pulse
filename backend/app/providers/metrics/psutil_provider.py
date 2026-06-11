from datetime import datetime
import os
import platform
import socket
import time

import psutil

from app.domain.models import (
    CpuMetrics,
    DiskMetrics,
    MemoryMetrics,
    NetworkStats,
    ProcessInfo,
    SwapMetrics,
    SystemInfo,
    SystemMetrics,
)
from app.providers.metrics.base import MetricsProvider


class PsutilMetricsProvider(MetricsProvider):
    def __init__(self) -> None:
        self._last_net = psutil.net_io_counters()
        self._last_net_time = time.monotonic()
        psutil.cpu_percent(interval=None)

    def get_system_info(self) -> SystemInfo:
        return SystemInfo(
            os_name=platform.system(),
            os_version=platform.version(),
            architecture=platform.machine(),
            hostname=socket.gethostname(),
            cpu_count=psutil.cpu_count(logical=True) or 0,
            boot_time=self._boot_time(),
        )

    def get_system_metrics(self) -> SystemMetrics:
        virtual_memory = psutil.virtual_memory()
        swap = self._swap_memory()
        return SystemMetrics(
            timestamp=datetime.utcnow(),
            cpu=CpuMetrics(usage_percent=psutil.cpu_percent(interval=None), load_average=self._load_average()),
            memory=MemoryMetrics(
                total=virtual_memory.total,
                available=virtual_memory.available,
                used=virtual_memory.used,
                usage_percent=virtual_memory.percent,
            ),
            swap=swap,
            disk=self.get_disk_stats(),
            network=self.get_network_stats(),
        )

    def get_processes(self) -> list[ProcessInfo]:
        processes: list[ProcessInfo] = []
        attrs = ["pid", "name", "status", "cpu_percent", "memory_percent", "num_threads", "create_time"]
        try:
            iterator = psutil.process_iter(attrs=attrs)
            for proc in iterator:
                try:
                    info = proc.info
                    start_time = info.get("create_time")
                    processes.append(
                        ProcessInfo(
                            pid=info["pid"],
                            name=info.get("name") or "unknown",
                            status=info.get("status") or "unknown",
                            cpu_percent=float(info.get("cpu_percent") or 0),
                            memory_percent=float(info.get("memory_percent") or 0),
                            thread_count=int(info.get("num_threads") or 0),
                            start_time=datetime.fromtimestamp(start_time) if start_time else None,
                        )
                    )
                except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess, PermissionError):
                    continue
        except PermissionError:
            return []
        return sorted(processes, key=lambda item: item.cpu_percent, reverse=True)

    def get_network_stats(self) -> NetworkStats:
        current = psutil.net_io_counters()
        now = time.monotonic()
        elapsed = max(now - self._last_net_time, 0.001)
        stats = NetworkStats(
            bytes_sent=current.bytes_sent,
            bytes_recv=current.bytes_recv,
            packets_sent=current.packets_sent,
            packets_recv=current.packets_recv,
            sent_per_sec=(current.bytes_sent - self._last_net.bytes_sent) / elapsed,
            recv_per_sec=(current.bytes_recv - self._last_net.bytes_recv) / elapsed,
        )
        self._last_net = current
        self._last_net_time = now
        return stats

    def get_disk_stats(self) -> DiskMetrics:
        usage = psutil.disk_usage(os.path.abspath(os.sep))
        return DiskMetrics(total=usage.total, used=usage.used, free=usage.free, usage_percent=usage.percent)

    @staticmethod
    def _load_average() -> tuple[float, float, float] | None:
        try:
            return os.getloadavg()
        except (AttributeError, OSError):
            return None

    @staticmethod
    def _swap_memory() -> SwapMetrics:
        try:
            swap = psutil.swap_memory()
            return SwapMetrics(total=swap.total, used=swap.used, free=swap.free, usage_percent=swap.percent)
        except OSError:
            return SwapMetrics(total=0, used=0, free=0, usage_percent=0)

    @staticmethod
    def _boot_time() -> datetime:
        try:
            return datetime.fromtimestamp(psutil.boot_time())
        except PermissionError:
            return datetime.utcnow()
