from app.domain.models import AiDiagnosticsRequest, AiDiagnosticsResponse
from app.providers.ai.base import AiProvider


class AiDiagnosticsService:
    def __init__(self, provider: AiProvider) -> None:
        self.provider = provider

    async def analyze(self, request: AiDiagnosticsRequest) -> AiDiagnosticsResponse:
        return await self.provider.analyze(request)

