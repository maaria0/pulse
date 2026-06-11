from fastapi import APIRouter, Depends

from app.dependencies import get_metrics_service
from app.domain.models import HistoryPoint, ProcessInfo, SystemInfo, SystemMetrics
from app.services.metrics_service import MetricsService

router = APIRouter(prefix="/system", tags=["system"])


@router.get("/info", response_model=SystemInfo)
def system_info(service: MetricsService = Depends(get_metrics_service)) -> SystemInfo:
    return service.system_info()


@router.get("/metrics", response_model=SystemMetrics)
def current_metrics(service: MetricsService = Depends(get_metrics_service)) -> SystemMetrics:
    return service.current_metrics()


@router.get("/processes", response_model=list[ProcessInfo])
def processes(service: MetricsService = Depends(get_metrics_service)) -> list[ProcessInfo]:
    return service.processes()


@router.get("/history", response_model=list[HistoryPoint])
def history(service: MetricsService = Depends(get_metrics_service)) -> list[HistoryPoint]:
    return service.history_repository.list()

