from app.domain.models import AiDiagnosticsRequest, AiDiagnosticsResponse, AiQuestionRequest, AiQuestionResponse
from app.providers.ai.base import AiProvider


class AiDiagnosticsService:
    def __init__(self, provider: AiProvider) -> None:
        self.provider = provider

    async def analyze(self, request: AiDiagnosticsRequest) -> AiDiagnosticsResponse:
        return await self.provider.analyze(request)

    async def ask(self, request: AiQuestionRequest) -> AiQuestionResponse:
        return await self.provider.ask(request)

