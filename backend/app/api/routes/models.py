"""Model registry endpoint — lists available LLM models per provider."""

from fastapi import APIRouter

from app.core.config import settings

router = APIRouter()


@router.get("")
def list_models() -> dict:
    """Return available models grouped by provider."""
    return {
        "default_provider": settings.DEFAULT_LLM_PROVIDER,
        "default_model": settings.DEFAULT_LLM_MODEL,
        "providers": {
            "openai": {
                "models": ["gpt-4o", "gpt-4o-mini"],
                "api_key_configured": bool(settings.OPENAI_API_KEY),
            },
            "google": {
                "models": ["gemini-2.0-flash", "gemini-2.0-pro"],
                "api_key_configured": bool(settings.GOOGLE_AI_API_KEY),
            },
            "ollama": {
                "models": ["llama3.2", "codellama", "deepseek-coder"],
                "base_url": settings.OLLAMA_BASE_URL,
            },
            "groq": {
                "models": ["qwen/qwen3.8-27b", "llama-3.3-70b-versatile", "llama-3.1-8b-instant"],
                "api_key_configured": bool(getattr(settings, "GROQ_API_KEY", "")),
            },
            "openrouter": {
                "models": ["google/gemma-4-31b-it:free", "openai/gpt-4o-mini", "anthropic/claude-3.5-sonnet"],
                "api_key_configured": bool(getattr(settings, "OPENROUTER_API_KEY", "")),
            },
            "sarvam": {
                "models": ["GLM-5.3 Flash", "sarvam-m", "sarvam-2b"],
                "api_key_configured": bool(getattr(settings, "SARVAM_API_KEY", "")),
            },
        },
    }