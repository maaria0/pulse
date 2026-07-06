from fastapi import APIRouter, Depends

from app.dependencies import get_ai_service
from app.domain.models import AiDiagnosticsRequest, AiDiagnosticsResponse, AiQuestionRequest, AiQuestionResponse
from app.services.ai_service import AiDiagnosticsService

router = APIRouter(prefix="/ai", tags=["ai"])


@router.post("/analyze", response_model=AiDiagnosticsResponse)
async def analyze(
    request: AiDiagnosticsRequest,
    service: AiDiagnosticsService = Depends(get_ai_service),
) -> AiDiagnosticsResponse:
    return await service.analyze(request)


@router.post("/ask", response_model=AiQuestionResponse)
async def ask(
    request: AiQuestionRequest,
    service: AiDiagnosticsService = Depends(get_ai_service),
) -> AiQuestionResponse:
    return await service.ask(request)

