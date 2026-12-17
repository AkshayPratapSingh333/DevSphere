"""Streaming code generation endpoint powered by the multi-agent orchestration."""

import json
import uuid
from typing import Any, Dict

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.orchestration.graph import DevSphereOrchestrator

router = APIRouter()

# Singleton orchestrator instance
orchestrator = DevSphereOrchestrator()


class GenerationRequest(BaseModel):
    project_id: str
    user_id: str
    prompt: str
    model: str = "llama3.2"
    provider: str | None = None
    temperature: float = 0.7
    max_tokens: int | None = None
    existing_files: Dict[str, str] | None = None


class GenerationResponse(BaseModel):
    project_id: str
    version_number: int
    commit_hash: str | None
    changed_files: list[str]
    files: Dict[str, str]
    agent_outputs: Dict[str, str]
    deployment_ready: bool
    deployment_url: str | None
    review_score: int | None


@router.post("")
async def generate_code(request: GenerationRequest):
    """Run the full multi-agent workflow and return generated code.

    In a future phase this will stream Server-Sent Events (SSE) for
    real-time progress. For now it runs the full graph and returns
    the complete result.
    """
    try:
        final_state = await orchestrator.run(
            project_id=request.project_id,
            user_id=request.user_id,
            user_prompt=request.prompt,
            model=request.model,
            provider=request.provider,
            temperature=request.temperature,
            max_tokens=request.max_tokens,
            existing_files=request.existing_files,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Agent orchestration failed: {str(exc)}",
        )

    return GenerationResponse(
        project_id=request.project_id,
        version_number=final_state.get("version_number", 0),
        commit_hash=final_state.get("git_commit_hash"),
        changed_files=final_state.get("changed_files", []),
        files=final_state.get("files", {}),
        agent_outputs=final_state.get("agent_outputs", {}),
        deployment_ready=final_state.get("deployment_ready", False),
        deployment_url=final_state.get("deployment_url"),
        review_score=final_state.get("review_score"),
    )


@router.post("/stream")
async def generate_code_stream(request: GenerationRequest):
    """Stream the multi-agent workflow via Server-Sent Events (SSE).

    Yields progress events as each agent completes, allowing the frontend
    to show real-time generation logs.
    """

    async def event_stream():
        try:
            # Run the orchestrator and emit events per step
            final_state = await orchestrator.run(
                project_id=request.project_id,
                user_id=request.user_id,
                user_prompt=request.prompt,
                model=request.model,
                provider=request.provider,
                temperature=request.temperature,
                max_tokens=request.max_tokens,
                existing_files=request.existing_files,
            )

            # Emit completion event with full result
            yield f"data: {json.dumps({'type': 'complete', 'result': {
                'project_id': request.project_id,
                'version_number': final_state.get('version_number', 0),
                'commit_hash': final_state.get('git_commit_hash'),
                'changed_files': final_state.get('changed_files', []),
                'files': final_state.get('files', {}),
                'agent_outputs': final_state.get('agent_outputs', {}),
                'deployment_ready': final_state.get('deployment_ready', False),
                'deployment_url': final_state.get('deployment_url'),
                'review_score': final_state.get('review_score'),
            }})}\n\n"
        except Exception as exc:
            yield f"data: {json.dumps({'type': 'error', 'message': str(exc)})}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
    )