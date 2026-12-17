"""Testing API endpoints — runs Pytest, Vitest, and Playwright test suites."""

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

from app.services.test_runner import test_runner

router = APIRouter()


class PytestRequest(BaseModel):
    project_id: str
    files: Dict[str, str]
    test_paths: Optional[List[str]] = None
    timeout: int = 120


class VitestRequest(BaseModel):
    project_id: str
    files: Dict[str, str]
    timeout: int = 120


class PlaywrightRequest(BaseModel):
    project_id: str
    files: Dict[str, str]
    timeout: int = 180


class TestResponse(BaseModel):
    project_id: str
    framework: str
    passed: int
    failed: int
    skipped: int
    total: int
    success: bool
    raw_output: str
    failures: List[str]


@router.post("/pytest", response_model=TestResponse)
async def run_pytest(request: PytestRequest):
    """Run Pytest tests for a Python project inside a Docker sandbox."""
    try:
        result = await test_runner.run_pytest(
            project_files=request.files,
            test_paths=request.test_paths,
            timeout=request.timeout,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Pytest execution failed: {str(exc)}",
        )

    return TestResponse(
        project_id=request.project_id,
        framework=result["framework"],
        passed=result["passed"],
        failed=result["failed"],
        skipped=result["skipped"],
        total=result["total"],
        success=result["success"],
        raw_output=result.get("raw_output", ""),
        failures=result.get("failures", []),
    )


@router.post("/vitest", response_model=TestResponse)
async def run_vitest(request: VitestRequest):
    """Run Vitest tests for a frontend project inside a Docker sandbox."""
    try:
        result = await test_runner.run_vitest(
            project_files=request.files,
            timeout=request.timeout,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Vitest execution failed: {str(exc)}",
        )

    return TestResponse(
        project_id=request.project_id,
        framework=result["framework"],
        passed=result["passed"],
        failed=result["failed"],
        skipped=result["skipped"],
        total=result["total"],
        success=result["success"],
        raw_output=result.get("raw_output", ""),
        failures=result.get("failures", []),
    )


@router.post("/playwright", response_model=TestResponse)
async def run_playwright(request: PlaywrightRequest):
    """Run Playwright E2E tests for a frontend project inside a Docker sandbox."""
    try:
        result = await test_runner.run_playwright(
            project_files=request.files,
            timeout=request.timeout,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Playwright execution failed: {str(exc)}",
        )

    return TestResponse(
        project_id=request.project_id,
        framework=result["framework"],
        passed=result["passed"],
        failed=result["failed"],
        skipped=result["skipped"],
        total=result["total"],
        success=result["success"],
        raw_output=result.get("raw_output", ""),
        failures=result.get("failures", []),
    )


@router.post("/run-all")
async def run_all_tests(
    project_id: str,
    files: Dict[str, str],
    timeout: int = 300,
) -> Dict[str, Any]:
    """Run all applicable test suites for a project.

    Detects the project stack and runs Pytest (Python files) and/or
    Vitest (frontend files). Returns combined results.
    """
    results: Dict[str, Any] = {
        "project_id": project_id,
        "suites": [],
        "overall_success": True,
        "total_passed": 0,
        "total_failed": 0,
        "total_skipped": 0,
    }

    has_backend = any(k.endswith(".py") for k in files.keys())
    has_frontend = any(
        k.endswith((".tsx", ".ts", ".jsx", ".js")) for k in files.keys()
    )

    if has_backend:
        pytest_result = await test_runner.run_pytest(
            project_files=files, timeout=timeout
        )
        results["suites"].append(pytest_result)
        results["total_passed"] += pytest_result["passed"]
        results["total_failed"] += pytest_result["failed"]
        results["total_skipped"] += pytest_result["skipped"]
        if not pytest_result["success"]:
            results["overall_success"] = False

    if has_frontend:
        vitest_result = await test_runner.run_vitest(
            project_files=files, timeout=timeout
        )
        results["suites"].append(vitest_result)
        results["total_passed"] += vitest_result["passed"]
        results["total_failed"] += vitest_result["failed"]
        results["total_skipped"] += vitest_result["skipped"]
        if not vitest_result["success"]:
            results["overall_success"] = False

    return results