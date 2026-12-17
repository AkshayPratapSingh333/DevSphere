"""Base class for all DevSphere specialized agents.

Each agent:
- Has a name and a role-specific system prompt.
- Receives the shared LangGraph state.
- Uses the LLMService to generate responses.
- Returns a dict of state updates to merge into the graph state.
"""

from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional

from app.services.llm import LLMService


class BaseAgent(ABC):
    """Abstract base agent for the DevSphere multi-agent system."""

    def __init__(self, name: Optional[str] = None, llm_service: Optional[LLMService] = None):
        self.name = name or self.__class__.name
        self.llm = llm_service or LLMService()

    @property
    @abstractmethod
    def system_prompt(self) -> str:
        """Role-specific system instructions for the LLM."""
        ...

    async def generate(
        self,
        user_prompt: str,
        context: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: Optional[int] = None,
    ) -> str:
        """Generate an LLM response using this agent's system prompt."""
        messages: List[dict] = [
            {"role": "system", "content": self.system_prompt},
        ]
        if context:
            messages.append(
                {"role": "system", "content": f"Additional context:\n{context}"}
            )
        messages.append({"role": "user", "content": user_prompt})
        return await self.llm.generate(
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
        )

    @abstractmethod
    async def run(self, state: Dict[str, Any]) -> Dict[str, Any]:
        """Execute the agent's logic on the shared state.

        Returns a partial state dict that will be merged into the graph state.
        """
        ...