from abc import ABC, abstractmethod

from app.domain.models import AiDiagnosticsRequest, AiDiagnosticsResponse


class AiProvider(ABC):
    @abstractmethod
    async def analyze(self, request: AiDiagnosticsRequest) -> AiDiagnosticsResponse:
        raise NotImplementedError

