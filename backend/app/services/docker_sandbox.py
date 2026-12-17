"""Docker sandbox service for isolated code execution.

Runs generated applications in disposable Docker containers for testing,
preview, and validation.  Each execution spins up a container, mounts the
project files, installs dependencies, runs the app, and returns logs /
exit status before tearing the container down.

Used by: app/api/routes/execution.py
"""

import os
import uuid
from typing import Optional, Dict, Any, List

import docker
from docker.models.containers import Container

from app.core.config import settings


class DockerSandbox:
    """Manages Docker containers for sandboxed code execution."""

    def __init__(self):
        self.client: Optional[docker.DockerClient] = None
        self._initialized = False

    def _ensure_client(self) -> docker.DockerClient:
        """Lazily initialize the Docker client."""
        if self._initialized and self.client is not None:
            return self.client
        try:
            self.client = docker.from_env()
            self._initialized = True
            return self.client
        except Exception as exc:
            raise RuntimeError(
                "Docker daemon is not available. "
                "Ensure Docker Desktop or Docker Engine is running. "
                f"Original error: {exc}"
            )

    async def build_image(
        self,
        project_files: Dict[str, str],
        tag: str = "devsphere-sandbox",
    ) -> str:
        """Build a Docker image from project files.

        Creates a temporary build context containing:
        - All project source files
        - A generated Dockerfile based on detected stack (Python/Node)

        Returns the image ID.
        """
        client = self._ensure_client()
        build_dir = f"/tmp/devsphere-build-{uuid.uuid4().hex[:8]}"
        os.makedirs(build_dir, exist_ok=True)

        try:
            # Write all project files into the build context
            for path, content in project_files.items():
                full_path = os.path.join(build_dir, path)
                os.makedirs(os.path.dirname(full_path), exist_ok=True)
                with open(full_path, "w", encoding="utf-8") as f:
                    f.write(content)

            # Generate an appropriate Dockerfile if none provided
            dockerfile_path = os.path.join(build_dir, "Dockerfile")
            if "Dockerfile" not in project_files:
                dockerfile = self._generate_dockerfile(project_files)
                with open(dockerfile_path, "w", encoding="utf-8") as f:
                    f.write(dockerfile)

            # Build the image
            image, build_logs = client.images.build(
                path=build_dir,
                tag=tag,
                rm=True,
                forcerm=True,
            )

            return image.id

        finally:
            # Clean up build context
            import shutil
            if os.path.exists(build_dir):
                shutil.rmtree(build_dir, ignore_errors=True)

    async def run_container(
        self,
        image_id: str,
        command: Optional[List[str]] = None,
        environment: Optional[Dict[str, str]] = None,
        ports: Optional[Dict[str, int]] = None,
        timeout: int = 120,
    ) -> Dict[str, Any]:
        """Run a container from the given image.

        Returns a dict with:
        - container_id
        - exit_code
        - logs (stdout + stderr)
        - duration_seconds
        """
        client = self._ensure_client()
        container: Container = client.containers.run(
            image=image_id,
            command=command,
            environment=environment or {},
            ports=ports or {},
            detach=True,
            remove=False,
            network_disabled=False,
        )

        try:
            result = container.wait(timeout=timeout)
            exit_code = result.get("StatusCode", -1)

            # Fetch logs
            logs = container.logs(stdout=True, stderr=True).decode("utf-8", errors="replace")

            return {
                "container_id": container.id,
                "exit_code": exit_code,
                "logs": logs,
                "status": result.get("Status", ""),
            }

        finally:
            # Always clean up the container
            try:
                container.remove(force=True)
            except Exception:
                pass

    async def execute_project(
        self,
        project_files: Dict[str, str],
        timeout: int = 120,
    ) -> Dict[str, Any]:
        """Full sandbox execution: build image → run container → return results.

        Auto-detects the project stack and selects the appropriate run command.
        """
        has_backend = any(k.endswith((".py",)) for k in project_files.keys())
        has_frontend = any(
            k.endswith((".tsx", ".ts", ".jsx", ".js")) for k in project_files.keys()
        )

        tag = f"devsphere-sandbox:{uuid.uuid4().hex[:8]}"

        # Build the image
        image_id = await self.build_image(project_files, tag=tag)

        # Determine run command
        if has_backend:
            command = [
                "python",
                "-m",
                "uvicorn",
                "app.main:app",
                "--host",
                "0.0.0.0",
                "--port",
                "8000",
            ]
            ports = {"8000/tcp": 8000}
        elif has_frontend:
            command = ["npm", "run", "dev"]
            ports = {"3000/tcp": 3000}
        else:
            command = ["sh", "-c", "echo 'No runnable entry point detected'"]
            ports = {}

        result = await self.run_container(
            image_id=image_id,
            command=command,
            ports=ports,
            timeout=timeout,
        )

        result["stack"] = (
            "backend"
            if has_backend
            else "frontend"
            if has_frontend
            else "unknown"
        )
        return result

    def _generate_dockerfile(self, project_files: Dict[str, str]) -> str:
        """Auto-generate a Dockerfile based on detected project contents."""
        has_requirements = any(
            k.endswith("requirements.txt") for k in project_files.keys()
        )
        has_package_json = any(
            k.endswith("package.json") for k in project_files.keys()
        )
        has_main_py = "app/main.py" in project_files or "main.py" in project_files

        if has_requirements or has_main_py:
            return (
                "FROM python:3.11-slim\n"
                "WORKDIR /app\n"
                "COPY . .\n"
                "RUN pip install --no-cache-dir -r requirements.txt 2>/dev/null || true\n"
                "EXPOSE 8000\n"
                'CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]\n'
            )
        if has_package_json:
            return (
                "FROM node:18-alpine\n"
                "WORKDIR /app\n"
                "COPY . .\n"
                "RUN npm install\n"
                "EXPOSE 3000\n"
                'CMD ["npm", "run", "dev"]\n'
            )
        return (
            "FROM alpine:latest\n"
            "WORKDIR /app\n"
            "COPY . .\n"
            'CMD ["sh", "-c", "echo \'No recognized stack\'"]\n'
        )

    def list_images(self) -> List[Dict[str, str]]:
        """List available Docker images."""
        client = self._ensure_client()
        images = client.images.list()
        return [{"id": img.id[:12], "tags": img.tags} for img in images]

    def prune(self) -> Dict[str, Any]:
        """Remove unused containers, images, and networks to free disk space."""
        client = self._ensure_client()
        return client.containers.prune()


# Module-level singleton
sandbox = DockerSandbox()