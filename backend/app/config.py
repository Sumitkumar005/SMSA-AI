"""Application settings loaded from environment / .env file."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    mongo_uri: str = "mongodb://localhost:27017"
    mongo_db: str = "smaa_ai"

    model_path: str = "yolov8n.pt"
    target_classes: str = "bottle"
    confidence: float = 0.35
    sample_every_seconds: float = 2.0

    media_dir: str = "./media"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def target_class_list(self) -> list[str]:
        return [c.strip().lower() for c in self.target_classes.split(",") if c.strip()]

    @property
    def cors_origin_list(self) -> list[str]:
        return [c.strip() for c in self.cors_origins.split(",") if c.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
