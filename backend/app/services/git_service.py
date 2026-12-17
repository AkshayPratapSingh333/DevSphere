"""Git service for version control operations.

Wraps common Git commands (init, add, commit, log, diff, checkout, revert,
tag) using subprocess.  Operates on a per-project working directory so that
each project maintains its own Git repository.

Used by: app/agents/version_control.py, app/api/routes/git.py
"""

import os
import subprocess
from typing import Any, Dict, List, Optional

from app.core.config import settings


class GitService:
    """Manages Git repositories for DevSphere projects."""

    def __init__(self, base_dir: str = "/tmp/devsphere-git"):
        self.base_dir = base_dir
        os.makedirs(self.base_dir, exist_ok=True)

    def _repo_path(self, project_id: str) -> str:
        return os.path.join(self.base_dir, project_id)

    def init_repo(self, project_id: str) -> Dict[str, Any]:
        """Initialize a new Git repository for a project."""
        repo_path = self._repo_path(project_id)
        os.makedirs(repo_path, exist_ok=True)

        # Write .gitignore
        gitignore_path = os.path.join(repo_path, ".gitignore")
        if not os.path.exists(gitignore_path):
            with open(gitignore_path, "w") as f:
                f.write(
                    "node_modules/\n__pycache__/\n*.pyc\n.env\n.next/\nbuild/\ndist/\n"
                )

        result = self._run_git(repo_path, ["init"])
        result["repo_path"] = repo_path
        return result

    def write_files(self, project_id: str, files: Dict[str, str]) -> None:
        """Write all project files into the Git working directory."""
        repo_path = self._repo_path(project_id)
        os.makedirs(repo_path, exist_ok=True)
        for path, content in files.items():
            full_path = os.path.join(repo_path, path)
            os.makedirs(os.path.dirname(full_path), exist_ok=True)
            with open(full_path, "w", encoding="utf-8") as f:
                f.write(content)

    def add_all(self, project_id: str) -> Dict[str, Any]:
        """Stage all changes (git add -A)."""
        repo_path = self._repo_path(project_id)
        return self._run_git(repo_path, ["add", "-A"])

    def commit(
        self, project_id: str, message: str, author: str = "DevSphere Agent"
    ) -> Dict[str, Any]:
        """Create a Git commit with the given message."""
        repo_path = self._repo_path(project_id)

        # Configure user if not set
        self._run_git(repo_path, ["config", "user.name", author])
        self._run_git(repo_path, ["config", "user.email", "agent@devsphere.local"])

        result = self._run_git(repo_path, ["commit", "-m", message])
        return result

    def log(self, project_id: str, limit: int = 10) -> Dict[str, Any]:
        """Show commit history."""
        repo_path = self._repo_path(project_id)
        fmt = "%H|%an|%ad|%s"
        result = self._run_git(
            repo_path,
            ["log", f"--pretty={fmt}", f"-n{limit}", "--date=iso"],
        )
        commits: List[Dict[str, str]] = []
        if result["success"] and result["output"]:
            for line in result["output"].strip().split("\n"):
                parts = line.split("|", 3)
                if len(parts) == 4:
                    commits.append(
                        {
                            "hash": parts[0],
                            "author": parts[1],
                            "date": parts[2],
                            "message": parts[3],
                        }
                    )
        return {"success": result["success"], "commits": commits}

    def diff(self, project_id: str, from_ref: str = "HEAD~1", to_ref: str = "HEAD") -> Dict[str, Any]:
        """Show diff between two refs."""
        repo_path = self._repo_path(project_id)
        return self._run_git(repo_path, ["diff", from_ref, to_ref])

    def checkout(self, project_id: str, ref: str) -> Dict[str, Any]:
        """Checkout a specific commit/branch."""
        repo_path = self._repo_path(project_id)
        return self._run_git(repo_path, ["checkout", ref])

    def revert(self, project_id: str, commit_hash: str) -> Dict[str, Any]:
        """Revert a specific commit."""
        repo_path = self._repo_path(project_id)
        return self._run_git(repo_path, ["revert", commit_hash, "--no-edit"])

    def tag(
        self, project_id: str, tag_name: str, message: Optional[str] = None
    ) -> Dict[str, Any]:
        """Create an annotated tag."""
        repo_path = self._repo_path(project_id)
        cmd = ["tag", "-a", tag_name, "-m", message or tag_name]
        return self._run_git(repo_path, cmd)

    def status(self, project_id: str) -> Dict[str, Any]:
        """Show working tree status."""
        repo_path = self._repo_path(project_id)
        result = self._run_git(repo_path, ["status", "--porcelain"])
        changed: List[str] = []
        if result["success"] and result["output"]:
            for line in result["output"].strip().split("\n"):
                if line.strip():
                    changed.append(line[3:] if len(line) > 3 else line)
        return {
            "success": result["success"],
            "changed_files": changed,
            "output": result["output"],
        }

    def get_commit_hash(self, project_id: str, ref: str = "HEAD") -> Optional[str]:
        """Get the full commit hash for a ref."""
        repo_path = self._repo_path(project_id)
        result = self._run_git(repo_path, ["rev-parse", ref])
        if result["success"]:
            return result["output"].strip()
        return None

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    def _run_git(self, repo_path: str, args: List[str]) -> Dict[str, Any]:
        """Run a git command in the given repository directory."""
        try:
            proc = subprocess.run(
                ["git"] + args,
                cwd=repo_path,
                capture_output=True,
                text=True,
                timeout=60,
            )
            return {
                "success": proc.returncode == 0,
                "returncode": proc.returncode,
                "output": proc.stdout.strip(),
                "error": proc.stderr.strip(),
            }
        except subprocess.TimeoutExpired:
            return {
                "success": False,
                "returncode": -1,
                "output": "",
                "error": "Git command timed out",
            }
        except FileNotFoundError:
            return {
                "success": False,
                "returncode": -1,
                "output": "",
                "error": "Git executable not found",
            }


# Module-level singleton
git_service = GitService()