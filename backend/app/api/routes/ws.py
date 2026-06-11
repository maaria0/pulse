import asyncio
import logging

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect

from app.dependencies import get_metrics_service
from app.services.metrics_service import MetricsService

logger = logging.getLogger(__name__)
router = APIRouter(tags=["websocket"])


@router.websocket("/ws/system")
async def system_stream(
    websocket: WebSocket,
    service: MetricsService = Depends(get_metrics_service),
) -> None:
    await websocket.accept()
    try:
        while True:
            payload = service.snapshot()
            await websocket.send_json(payload.model_dump(mode="json"))
            await asyncio.sleep(1)
    except WebSocketDisconnect:
        logger.info("System WebSocket client disconnected")
    except Exception:
        logger.exception("System WebSocket stream failed")
        await websocket.close(code=1011)

