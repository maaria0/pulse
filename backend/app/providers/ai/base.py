from abc import ABC, abstractmethod

from app.domain.models import (
    AiDiagnosticsRequest,
    AiDiagnosticsResponse,
    AiQuestionRequest,
    AiQuestionResponse,
)


class AiProvider(ABC):
    @abstractmethod
    async def analyze(self, request: AiDiagnosticsRequest) -> AiDiagnosticsResponse:
        raise NotImplementedError

    @abstractmethod
    async def ask(self, request: AiQuestionRequest) -> AiQuestionResponse:
        raise NotImplementedError

