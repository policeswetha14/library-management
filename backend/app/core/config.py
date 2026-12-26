from functools import lru_cache
from urllib.parse import urlparse

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = "sqlite:///./library.db"
    secret_key: str = "development-only-change-me"
    access_token_expire_minutes: int = 60
    borrowing_period_days: int = Field(default=14, ge=1)
    max_active_issues: int = Field(default=5, ge=1)
    fine_per_day: float = Field(default=0.50, ge=0)
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    google_books_api_key: str | None = None

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def allow_private_network(self) -> bool:
        origins = self.cors_origin_list
        loopback_hosts = {"localhost", "127.0.0.1", "::1"}
        return bool(origins) and all(urlparse(origin).hostname in loopback_hosts for origin in origins)


@lru_cache
def get_settings() -> Settings:
    return Settings()
