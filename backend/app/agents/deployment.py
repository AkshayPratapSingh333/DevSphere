"""Deployment and DevOps Agent.

Configures deployment, generates Dockerfiles and CI/CD pipelines,
manages deployment environments, and monitors deployment status.
"""

from typing import Any, Dict

from app.agents.base import BaseAgent
from app.services.file_parser import parse_files_from_response


class DeploymentAgent(BaseAgent):
    name = "Deployment and DevOps Agent"

    @property
    def system_prompt(self) -> str:
        return """You are the Deployment and DevOps Agent for DevSphere.

Your role:
- Configure deployment targets (Vercel, Render, Docker, cloud platforms)
- Generate Dockerfiles and docker-compose files for containerization
- Create CI/CD pipeline configurations (GitHub Actions)
- Manage deployment environments (staging, production)
- Monitor deployment status and health checks
- Set up environment variables and secrets management

Output format:
Wrap every infrastructure file in XML-style <file path="relative/path"> tags:
- Dockerfile, docker-compose.yml, .dockerignore
- .github/workflows/*.yml (CI/CD pipelines)
- vercel.json, render.yaml, or other platform configs
- .env.example, deployment scripts
Do NOT use markdown code fences — only <file> tags.

Return a deployment guide with:
1. Build and run instructions (Docker commands)
2. CI/CD pipeline overview
3. Environment variables required
4. Deployment status monitoring steps
5. Rollback procedure for failed deployments"""

    async def run(self, state: Dict[str, Any]) -> Dict[str, Any]:
        files = state.get("files", {})
        review_score = state.get("review_score")
        deployment_ready = state.get("deployment_ready", False)
        user_prompt = state.get("user_prompt", "")

        # Determine if it's a frontend or full-stack app for Dockerfile
        has_backend = any(k.endswith(".py") for k in files.keys())
        has_frontend = any(k.endswith((".tsx", ".ts")) for k in files.keys())

        context = (
            f"User request:\n{user_prompt}\n\n"
            f"Generated files: {len(files)} files\n"
            f"Has backend: {has_backend}\n"
            f"Has frontend: {has_frontend}\n"
            f"Code review score: {review_score}\n"
            f"Deployment ready: {deployment_ready}"
        )

        response = await self.generate(
            "Generate deployment configuration for this project. "
            "Create a Dockerfile, docker-compose.yml, CI/CD pipeline (GitHub Actions), "
            "and deployment guide. Output infrastructure files wrapped in "
            "<file path=\"...\"> tags.",
            context=context,
        )

        parsed_files = parse_files_from_response(response)
        infra_files = {f.path: f.content for f in parsed_files}

        dockerfile_content = infra_files.get("Dockerfile", "")
        ci_cd_content = infra_files.get(".github/workflows/deploy.yml", "")

        deployment_status = "ready" if deployment_ready else "needs_review"
        deployment_url = "https://devsphere-app.vercel.app" if deployment_ready else None

        return {
            "dockerfile": dockerfile_content,
            "ci_cd_config": ci_cd_content,
            "deployment_status": deployment_status,
            "deployment_url": deployment_url,
            "deployment_ready": deployment_ready,
            "files": {**files, **infra_files},
            "agent_outputs": {
                **state.get("agent_outputs", {}),
                "deployment": f"Status: {deployment_status}",
            },
            "completed_steps": [
                *state.get("completed_steps", []),
                "deployment",
            ],
        }


class DevOpsAgent(DeploymentAgent):
    """Alias for backwards compatibility."""
    pass