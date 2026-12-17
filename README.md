# DevSphere — Autonomous Agentic Software Engineering Platform

DevSphere transforms natural-language requirements into fully functional, tested, secure, and deployable applications using coordinated autonomous AI agents.

---

## Functional Modules

| Module | Description |
|---|---|
| **Prompt-to-App** | Generate full-stack applications from natural-language instructions. |
| **AI Agent Orchestration** | Coordinate 10 specialized agents via LangGraph (`planner`, `architecture`, `frontend`, `backend`, `database`, `testing`, `security`, `code_review`, `version_control`, `deployment`). |
| **Live Code Editor** | View and edit generated source code with Monaco Editor (`@monaco-editor/react`). |
| **Live Preview** | Preview React/web application changes in real time via Sandpack (`@codesandbox/sandpack-react`). |
| **Automated Debugging** | Execute commands and test suites in an isolated Docker sandbox (`docker_sandbox.py`, `test_runner.py`). |
| **Security Testing** | Identify vulnerabilities and insecure dependencies using Bandit and `pip-audit`. |
| **Version History** | Maintain immutable version snapshots and Git-based commit history. |
| **Code Comparison** | Compare diffs between versions and Git commits. |
| **Rollback** | Restore previously working versions or Git commits. |
| **Deployment** | Package and deploy applications to cloud platforms (Vercel, Cloudflare, Docker). |
| **CI/CD** | Automate build, test, security scan, and deployment pipelines. |
| **Monitoring** | Track application health, errors, and performance metrics. |
| **Project Management** | Manage projects, tasks, agent logs, and development progress. |

---

## System Architecture

DevSphere is structured into six core layers:

1. **User Interface Layer (Next.js 16 + React 19 + Tailwind v4)**: Prompt input, Monaco code editor, Sandpack live preview, Ops panel (Sandbox, Security, Git, Deploy), and project dashboard with a **Royal Golden Red** light/dark theme.
2. **Agent Orchestration Layer (LangGraph)**: Stateful directed graph (`DevSphereOrchestrator`) managing parallel and sequential agent execution.
3. **AI Agent Layer**: Specialized agents for planning, architecture, frontend, backend, database, testing, security, code review, version control, and deployment.
4. **Execution Layer (Docker Sandbox)**: Isolated container execution for running generated code and `pytest` suites safely.
5. **Version Control Layer (Git + Snapshots)**: Git commits, diffs, and rollback paired with PostgreSQL version snapshots.
6. **Infrastructure Layer**: PostgreSQL (persistent state), Redis (caching/queues), Clerk (authentication), and FastAPI (API gateway).

---

## High-Level Design (HLD)

```mermaid
flowchart TB
    User["User (Browser)"] --> UI["Next.js 16 Frontend\n(Monaco + Sandpack + OpsPanel)"]
    UI -->|"REST + Clerk JWT"| API["FastAPI Backend (:8000)"]
    API --> Orch["LangGraph Orchestrator"]
    Orch --> Agents["10 Specialized AI Agents"]
    API --> Sandbox["Docker Sandbox"]
    API --> Sec["Security Scanner\n(Bandit + pip-audit)"]
    API --> Git["Git Service"]
    API --> DB[("PostgreSQL")]
    API --> Cache[("Redis")]
```

---

## Low-Level Design (LLD)

### Multi-Agent Generation & Verification Flow

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Next.js Frontend
    participant API as FastAPI (/api/generate)
    participant LG as LangGraph Orchestrator
    participant SB as Docker Sandbox
    participant SEC as Security Scanner
    participant GIT as Git Service

    U->>FE: Enter natural-language prompt
    FE->>API: POST /api/generate
    API->>LG: Run planner -> architecture -> (frontend, backend, database)
    LG->>SB: Run automated tests
    LG->>SEC: Run Bandit & pip-audit
    LG->>GIT: Create commit snapshot
    API-->>FE: Return generatedFiles, version, & logs
    FE-->>U: Render in Monaco Editor + Sandpack Preview
```

---

## Database Schema

Defined in `backend/app/models/project.py` (SQLAlchemy + PostgreSQL):

```mermaid
erDiagram
    PROJECTS ||--o{ PROJECT_FILES : contains
    PROJECTS ||--o{ VERSIONS : tracks

    PROJECTS {
        string id PK "UUID (36)"
        string user_id "Clerk User ID (indexed)"
        string name "Project name"
        string model "Default LLM model"
        int current_version "Latest version number"
        boolean is_public "Visibility flag"
        datetime created_at
        datetime updated_at
    }

    PROJECT_FILES {
        int id PK "Auto-increment"
        string project_id FK "-> projects.id"
        string path "Relative file path"
        text content "File source code"
        datetime created_at
        datetime updated_at
    }

    VERSIONS {
        int id PK "Auto-increment"
        string project_id FK "-> projects.id"
        int version_number "Sequential version"
        text prompt "User prompt"
        string model "LLM used"
        text changed_files "JSON list of paths"
        string type "ai | manual | restore"
        int file_count
        int restored_from "Nullable source version"
        datetime created_at
    }
```

---

## Tech Stack (What & Why)

| Technology | Role | Why It Is Used |
|---|---|---|
| **Next.js 16 + React 19** | Frontend framework | App Router, server/client rendering, fast developer experience. |
| **Tailwind CSS v4 + shadcn/ui** | Styling & UI primitives | Consistent design tokens (Royal Golden Red light/dark theme) and accessible components. |
| **Monaco Editor** | Live Code Editor | VS Code-grade editing, syntax highlighting, and multi-file navigation. |
| **Sandpack** | Live Preview | In-browser bundler for instant preview of generated React/web apps. |
| **Clerk** | Authentication | Secure JWT-based user authentication across Next.js and FastAPI. |
| **FastAPI** | Backend API | High-performance async Python API with automatic OpenAPI docs. |
| **LangGraph + LangChain** | Agent Orchestration | Stateful multi-agent workflows with parallel execution and error recovery. |
| **PostgreSQL + SQLAlchemy** | Primary Database | Relational integrity for projects, files, and immutable version history. |
| **Redis** | Cache & Queue | Low-latency caching and background task coordination. |
| **Docker** | Execution Sandbox | Isolates untrusted generated code and test runs from the host OS. |
| **Bandit & pip-audit** | Security Testing | Static analysis and dependency vulnerability scanning. |

---

## How to Run the Project

### 1. Prerequisites
- **Node.js** 20+ (`v22.16.0` verified)
- **Python** 3.12+
- **Docker** (for PostgreSQL, Redis, and sandboxed execution)
- **Git**

### 2. Environment Setup
Copy `.env.example` to `.env.local` in the root directory and configure Clerk + FastAPI URL:
```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_API_URL=http://localhost:8000
```

In `backend/`, copy `backend/.env.example` to `backend/.env` and configure your database, Redis, and LLM provider keys. When running FastAPI locally against `backend/docker-compose.yml`, PostgreSQL is exposed on port `5434` and Redis on port `6381`:
```env
DATABASE_URL=postgresql+psycopg2://devsphere:devsphere@localhost:5434/devsphere
ASYNC_DATABASE_URL=postgresql+asyncpg://devsphere:devsphere@localhost:5434/devsphere
REDIS_URL=redis://localhost:6381/0
```

### 3. Start Backend Infrastructure (PostgreSQL + Redis + FastAPI)
Start PostgreSQL and Redis with Docker, then run the FastAPI server locally:
```bash
cd backend
docker compose up -d db redis
python -m venv .venv
.venv\Scripts\activate   # Windows
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

> Alternatively, to run the backend inside Docker as well, use `db:5432` and `redis:6379` in `backend/.env` and run `docker compose up -d` (without running `uvicorn` locally).

### 4. Start Frontend (Next.js)
In a separate terminal from the project root:
```bash
npm install
npm run dev
cd worker npm run dev
```

Open `http://localhost:3000` in your browser.
