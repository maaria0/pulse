from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Pulse"
    environment: str = "development"
    cors_origins: str = "http://localhost:3000"
    database_url: str = "postgresql://localhost/pulse"
    gemini_api_key: str | None = None
    gemini_model: str = "gemini-2.5-flash-lite"
    metrics_history_limit: int = 600

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
