from datetime import datetime
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field


class RiskLevel(str, Enum):
    low = "low"
    medium = "medium"
    high = "high"
    critical = "critical"


class AlertSeverity(str, Enum):
    warning = "warning"
    critical = "critical"


class SystemInfo(BaseModel):
    os_name: str
    os_version: str
    architecture: str
    hostname: str
    cpu_count: int
    boot_time: datetime


class CpuMetrics(BaseModel):
    usage_percent: float
    load_average: tuple[float, float, float] | None = None


class MemoryMetrics(BaseModel):
    total: int
    available: int
    used: int
    usage_percent: float


class SwapMetrics(BaseModel):
    total: int
    used: int
    free: int
    usage_percent: float


class DiskMetrics(BaseModel):
    total: int
    used: int
    free: int
    usage_percent: float


class NetworkStats(BaseModel):
    bytes_sent: int
    bytes_recv: int
    packets_sent: int
    packets_recv: int
    sent_per_sec: float = 0
    recv_per_sec: float = 0


class SystemMetrics(BaseModel):
    timestamp: datetime
    cpu: CpuMetrics
    memory: MemoryMetrics
    swap: SwapMetrics
    disk: DiskMetrics
    network: NetworkStats


class ProcessInfo(BaseModel):
    pid: int
    name: str
    status: str
    cpu_percent: float
    memory_percent: float
    thread_count: int
    start_time: datetime | None = None


class HistoryPoint(BaseModel):
    timestamp: datetime
    cpu_percent: float
    memory_percent: float
    disk_percent: float
    network_sent_per_sec: float
    network_recv_per_sec: float


class Alert(BaseModel):
    id: str
    metric: str
    message: str
    severity: AlertSeverity
    value: float
    threshold: float
    created_at: datetime
    resolved_at: datetime | None = None

    @property
    def active(self) -> bool:
        return self.resolved_at is None


class AlertThresholds(BaseModel):
    cpu: float = Field(default=90, ge=1, le=100)
    memory: float = Field(default=90, ge=1, le=100)
    disk: float = Field(default=90, ge=1, le=100)


class AlertThresholdUpdate(BaseModel):
    cpu: float | None = Field(default=None, ge=1, le=100)
    memory: float | None = Field(default=None, ge=1, le=100)
    disk: float | None = Field(default=None, ge=1, le=100)


class AiDiagnosticsRequest(BaseModel):
    current_metrics: SystemMetrics
    top_processes: list[ProcessInfo] = Field(default_factory=list)
    active_alerts: list[Alert] = Field(default_factory=list)
    history: list[HistoryPoint] = Field(default_factory=list)


class AiDiagnosticsResponse(BaseModel):
    summary: str
    likely_causes: list[str]
    recommendations: list[str]
    risk_level: RiskLevel


class AiQuestionRequest(BaseModel):
    current_metrics: SystemMetrics
    top_processes: list[ProcessInfo] = Field(default_factory=list)
    active_alerts: list[Alert] = Field(default_factory=list)
    history: list[HistoryPoint] = Field(default_factory=list)
    question: str


class AiQuestionResponse(BaseModel):
    answer: str


class StreamPayload(BaseModel):
    system: SystemInfo
    metrics: SystemMetrics
    processes: list[ProcessInfo]
    active_alerts: list[Alert]
    alert_thresholds: AlertThresholds
    history: list[HistoryPoint]
    meta: dict[str, Any] = Field(default_factory=dict)
