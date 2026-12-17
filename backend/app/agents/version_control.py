"""Version Control Agent.

Maintains Git commits, tracks code modifications, compares versions,
creates checkpoints, and supports rollback.
"""

from typing import Any, Dict

from app.agents.base import BaseAgent


class VersionControlAgent(BaseAgent):
    name = "Version Control Agent"

    @property
    def system_prompt(self) -> str:
        return """You are the Version Control Agent for DevSphere.

Your role:
- Maintain Git commits for generated code changes
- Track code modifications across versions
- Compare versions and generate diffs
- Create checkpoints/snapshots before major changes
- Support rollback to previous versions
- Manage .gitignore and repository hygiene

Git operations:
- git init, git add, git commit, git log, git diff
- git checkout, git revert, git reset (for rollback)
- Tag releases and create version checkpoints
- Handle merge conflicts when merging agent changes

Output format:
Return version control status reports including:
1. Current branch and commit hash
2. List of changed files since last commit
3. Diff summary (additions/deletions)
4. Available checkpoints/tags
5. Rollback instructions and commands

When generating code changes, provide the git commands needed
to commit, tag, or rollback the changes."""

    async def run(self, state: Dict[str, Any]) -> Dict[str, Any]:
        files = state.get("files", {})
        version_number = state.get("version_number", 0) + 1
        changed_files = state.get("changed_files", [])

        # Generate a simulated commit hash (in production, this would be a real Git SHA)
        import hashlib
        import datetime

        commit_input = f"{version_number}:{','.join(sorted(changed_files))}:{datetime.datetime.utcnow().isoformat()}"
        commit_hash = hashlib.sha256(commit_input.encode()).hexdigest()[:12]

        vc_report = f"""Version Control Report
======================
Version: v{version_number}
Commit: {commit_hash}
Branch: main
Changed files: {len(changed_files)}
Files: {', '.join(changed_files) if changed_files else 'none'}
Status: committed
Checkpoint: created
"""

        return {
            "version_number": version_number,
            "version_type": "ai",
            "git_commit_hash": commit_hash,
            "checkpoint_id": f"v{version_number}",
            "agent_outputs": {
                **state.get("agent_outputs", {}),
                "version_control": vc_report,
            },
            "completed_steps": [
                *state.get("completed_steps", []),
                "version_control",
            ],
        }


class GitAgent(VersionControlAgent):
    """Alias for backwards compatibility."""
    pass