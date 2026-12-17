"""LLM provider abstraction supporting OpenAI, Google (Gemini), and Ollama.

Each provider implements a common `generate` interface.  The `LLMService`
routes requests to the configured provider based on settings.
"""

from abc import ABC, abstractmethod
from typing import List, Optional

import httpx

from app.core.config import settings


class LLMProvider(ABC):
    """Abstract base class for LLM providers."""

    @abstractmethod
    async def generate(
        self,
        messages: List[dict],
        model: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: Optional[int] = None,
    ) -> str:
        """Generate a completion from a list of chat messages."""
        ...


class OpenAIProvider(LLMProvider):
    """OpenAI-compatible API provider (OpenAI, Azure, etc.)."""

    def __init__(self, api_key: str, base_url: str = "https://api.openai.com/v1"):
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")

    async def generate(
        self,
        messages: List[dict],
        model: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: Optional[int] = None,
    ) -> str:
        model = model or "gpt-4o-mini"
        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(
                f"{self.base_url}/chat/completions",
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": model,
                    "messages": messages,
                    "temperature": temperature,
                    "max_tokens": max_tokens,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            return data["choices"][0]["message"]["content"]


class GoogleProvider(LLMProvider):
    """Google Generative AI (Gemini) provider."""

    def __init__(self, api_key: str):
        self.api_key = api_key
        self.base_url = "https://generativelanguage.googleapis.com/v1beta"

    async def generate(
        self,
        messages: List[dict],
        model: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: Optional[int] = None,
    ) -> str:
        model = model or "gemini-2.0-flash"
        # Convert OpenAI-style messages to Gemini format
        contents = []
        for msg in messages:
            role = "user" if msg["role"] in ("user", "system") else "model"
            contents.append({"role": role, "parts": [{"text": msg["content"]}]})
        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(
                f"{self.base_url}/models/{model}:generateContent",
                headers={"Content-Type": "application/json"},
                params={"key": self.api_key},
                json={
                    "contents": contents,
                    "generationConfig": {
                        "temperature": temperature,
                        "maxOutputTokens": max_tokens,
                    },
                },
            )
            resp.raise_for_status()
            data = resp.json()
            return data["candidates"][0]["content"]["parts"][0]["text"]


class OllamaProvider(LLMProvider):
    """Ollama local LLM provider (OpenAI-compatible /api/chat endpoint)."""

    def __init__(self, base_url: str = "http://localhost:11434"):
        self.base_url = base_url.rstrip("/")

    async def generate(
        self,
        messages: List[dict],
        model: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: Optional[int] = None,
    ) -> str:
        model = model or "llama3.2"
        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(
                f"{self.base_url}/api/chat",
                json={
                    "model": model,
                    "messages": messages,
                    "stream": False,
                    "options": {
                        "temperature": temperature,
                        "num_predict": max_tokens,
                    },
                },
            )
            resp.raise_for_status()
            data = resp.json()
            return data["message"]["content"]


# ─────────────────────────────────────────────────────────────────────────
# OpenAI-compatible providers (Groq, NVIDIA NIM, OpenRouter)
# ─────────────────────────────────────────────────────────────────────────

class OpenAICompatibleProvider(LLMProvider):
    """Base class for any OpenAI-compatible API (Groq, NVIDIA NIM, OpenRouter, etc.)."""

    def __init__(
        self,
        api_key: str,
        base_url: str,
        default_model: str = "gpt-4o-mini",
        extra_headers: Optional[dict] = None,
    ):
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.default_model = default_model
        self.extra_headers = extra_headers or {}

    async def generate(
        self,
        messages: List[dict],
        model: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: Optional[int] = None,
    ) -> str:
        model = model or self.default_model
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            **self.extra_headers,
        }
        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(
                f"{self.base_url}/chat/completions",
                headers=headers,
                json={
                    "model": model,
                    "messages": messages,
                    "temperature": temperature,
                    "max_tokens": max_tokens,
                    "stream": False,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            return data["choices"][0]["message"]["content"]


class GroqProvider(OpenAICompatibleProvider):
    """Groq — free fast inference (llama-3.1-8b-instant, mixtral-8x7b, gemma-7b-it, etc.)."""

    def __init__(self, api_key: str, base_url: str = "https://api.groq.com/openai/v1"):
        super().__init__(
            api_key=api_key,
            base_url=base_url,
            default_model="llama-3.1-8b-instant",
        )


class NVIDIAProvider(OpenAICompatibleProvider):
    """NVIDIA NIM — free tier via integrate.api.nvidia.com."""

    def __init__(self, api_key: str, base_url: str = "https://integrate.api.nvidia.com/v1"):
        super().__init__(
            api_key=api_key,
            base_url=base_url,
            default_model="meta/llama-3.1-8b-instruct",
        )


class OpenRouterProvider(OpenAICompatibleProvider):
    """OpenRouter — unified access to many free models."""

    def __init__(
        self,
        api_key: str,
        base_url: str = "https://openrouter.ai/api/v1",
    ):
        super().__init__(
            api_key=api_key,
            base_url=base_url,
            default_model="openrouter/auto",
            extra_headers={
                "HTTP-Referer": "https://devsphere.local",
                "X-Title": "DevSphere AI Agent Platform",
            },
        )


# ─────────────────────────────────────────────────────────────────────────
# Sarvam provider (paid Indic-language LLM)
# ─────────────────────────────────────────────────────────────────────────

class SarvamProvider(LLMProvider):
    """Sarvam AI — Indic-language models (Sarvam-2, etc.)."""

    def __init__(self, api_key: str, base_url: str = "https://api.sarvam.ai"):
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")

    async def generate(
        self,
        messages: List[dict],
        model: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: Optional[int] = None,
    ) -> str:
        model = model or "sarvam-2"
        prompt = "\n".join(f"{m['role'].upper()}: {m['content']}" for m in messages)
        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(
                f"{self.base_url}/v1/generate",
                headers={
                    "api-key": self.api_key,
                    "Content-Type": "application/json",
                },
                json={
                    "model": model,
                    "prompt": prompt,
                    "temperature": temperature,
                    "max_tokens": max_tokens,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            return data.get("response") or data.get("text") or str(data)


class LLMService:
    """Routes LLM requests to the configured provider."""

    _providers: dict = {}

    @classmethod
    def get_provider(cls, provider_name: Optional[str] = None) -> LLMProvider:
        name = provider_name or settings.DEFAULT_LLM_PROVIDER
        if name in cls._providers:
            return cls._providers[name]

        if name == "openai":
            provider = OpenAIProvider(api_key=settings.OPENAI_API_KEY)
        elif name == "google":
            provider = GoogleProvider(api_key=settings.GOOGLE_AI_API_KEY)
        elif name == "ollama":
            provider = OllamaProvider(base_url=settings.OLLAMA_BASE_URL)
        elif name == "groq":
            provider = GroqProvider(
                api_key=settings.GROQ_API_KEY,
                base_url=settings.GROQ_BASE_URL,
            )
        elif name == "nvidia":
            provider = NVIDIAProvider(
                api_key=settings.NVIDIA_API_KEY,
                base_url=settings.NVIDIA_BASE_URL,
            )
        elif name == "openrouter":
            provider = OpenRouterProvider(
                api_key=settings.OPENROUTER_API_KEY,
                base_url=settings.OPENROUTER_BASE_URL,
            )
        elif name == "sarvam":
            provider = SarvamProvider(
                api_key=settings.SARVAM_API_KEY,
                base_url=settings.SARVAM_BASE_URL,
            )
        else:
            raise ValueError(f"Unknown LLM provider: {name}")

        cls._providers[name] = provider
        return provider

    async def generate(
        self,
        messages: List[dict],
        provider: Optional[str] = None,
        model: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: Optional[int] = None,
    ) -> str:
        llm_provider = self.get_provider(provider)
        model = model or settings.DEFAULT_LLM_MODEL
        return await llm_provider.generate(
            messages=messages,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
        )