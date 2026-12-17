"""Security API endpoints — runs Bandit, Semgrep, pip-audit, npm audit, and secret detection."""

from typing import Any, Dict

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

from app.services.security_scanner import security_scanner

router = APIRouter()


class SecurityScanRequest(BaseModel):
    project_id: str
    files: Dict[str, str]


class SecurityScanResponse(BaseModel):
    project_id: str
    risk_level: str
    vulnerabilities: list
    secret_detection: dict
    dependency_vulnerabilities: list
    owasp_compliance: dict
    tools_run: list
    raw_results: dict


@router.post("/scan", response_model=SecurityScanResponse)
async def scan_project(request: SecurityScanRequest):
    """Run full security assessment on a project.

    Scans for:
    - SAST vulnerabilities (Bandit for Python, Semgrep for multi-language)
    - Dependency vulnerabilities (pip-audit, npm audit)
    - Hardcoded secrets (regex-based detection)
    - OWASP Top 10 compliance
    """
    try:
        report = await security_scanner.scan_project(project_files=request.files)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Security scan failed: {str(exc)}",
        )

    return SecurityScanResponse(
        project_id=request.project_id,
        risk_level=report["risk_level"],
        vulnerabilities=report["vulnerabilities"],
        secret_detection=report["secret_detection"],
        dependency_vulnerabilities=report["dependency_vulnerabilities"],
        owasp_compliance=report["owasp_compliance"],
        tools_run=report["tools_run"],
        raw_results=report["raw_results"],
    )


@router.get("/tools")
async def list_security_tools() -> Dict[str, Any]:
    """List available security scanning tools."""
    return {
        "tools_available": security_scanner.tools_available,
        "tools": {
            "bandit": "Python SAST scanner",
            "semgrep": "Multi-language SAST scanner",
            "pip-audit": "Python dependency vulnerability scanner",
            "npm-audit": "Node.js dependency vulnerability scanner",
            "secret_detection": "Regex-based hardcoded secret detection",
        },
    }