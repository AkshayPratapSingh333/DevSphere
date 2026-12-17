"""Application configuration using pydantic-settings.

Loads all settings from environment variables (.env file).
Provides a single, typed, cached settings instance used throughout the app.
"""

from functools import lru_cache

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings.

    All fields are read from environment variables with sensible defaults.
    Set `extra = "ignore"` so unknown env vars don't break startup.
    """

    # ── App ──────────────────────────────────────────────────────────────
    APP_NAME: str = "DevSphere"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True
    SECRET_KEY: str = "your-secret-key-change-in-production"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    # ── Database (PostgreSQL) ────────────────────────────────────────────
    DATABASE_URL: str = (
        "postgresql+psycopg2://devsphere:devsphere@localhost:5433/devsphere"
    )
    ASYNC_DATABASE_URL: str = (
        "postgresql+asyncpg://devsphere:devsphere@localhost:5433/devsphere"
    )

    # ── Redis (Cache / Queue) ────────────────────────────────────────────
    REDIS_URL: str = "redis://redis:6379/0"

    # ── LLM Provider API Keys ────────────────────────────────────────────
    OPENAI_API_KEY: str = ""
    GOOGLE_AI_API_KEY: str = ""
    GROQ_API_KEY: str = ""
    NVIDIA_API_KEY: str = ""
    OPENROUTER_API_KEY: str = ""
    SARVAM_API_KEY: str = ""

    # ── Provider Base URLs ───────────────────────────────────────────────
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    GROQ_BASE_URL: str = "https://api.groq.com/openai/v1"
    NVIDIA_BASE_URL: str = "https://integrate.api.nvidia.com/v1"
    OPENROUTER_BASE_URL: str = "https://openrouter.ai/api/v1"
    SARVAM_BASE_URL: str = "https://api.sarvam.ai"

    # ── Default LLM ──────────────────────────────────────────────────────
    DEFAULT_LLM_PROVIDER: str = "groq"
    DEFAULT_LLM_MODEL: str = "llama-3.1-8b-instant"

    # ── CORS ─────────────────────────────────────────────────────────────
    FRONTEND_URL: str = "http://localhost:3000"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = True
        extra = "ignore"


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance (env vars read once)."""
    return Settings()


settings = get_settings()