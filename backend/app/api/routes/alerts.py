from fastapi import APIRouter, Depends

from app.dependencies import get_alert_service
from app.domain.models import Alert, AlertThresholdUpdate, AlertThresholds
from app.services.alert_service import AlertService

router = APIRouter(prefix="/alerts", tags=["alerts"])


@router.get("/active", response_model=list[Alert])
def active_alerts(service: AlertService = Depends(get_alert_service)) -> list[Alert]:
    return service.active()


@router.get("/history", response_model=list[Alert])
def alert_history(service: AlertService = Depends(get_alert_service)) -> list[Alert]:
    return service.history()


@router.get("/thresholds", response_model=AlertThresholds)
def alert_thresholds(service: AlertService = Depends(get_alert_service)) -> AlertThresholds:
    return service.thresholds()


@router.patch("/thresholds", response_model=AlertThresholds)
def update_alert_thresholds(
    update: AlertThresholdUpdate,
    service: AlertService = Depends(get_alert_service),
) -> AlertThresholds:
    return service.update_thresholds(update)
