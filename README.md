# DevSphere

DevSphere is an AI-assisted software engineering workspace. The current app combines a Next.js frontend with a Cloudflare Worker API. A separate FastAPI backend is also present, but it is an experimental scaffold and is not the API used by the current frontend.

## Implementation status

The project is **not fully production-ready**. The table below describes the checked-in implementation, not a deployment or security certification.

| Area | Status | What is currently implemented |
|---|---|---|
| Frontend shell and authentication | Implemented | Next.js app, Clerk sign-in/sign-up, protected dashboard routes, sidebar, theme controls |
| Project dashboard | Implemented | Create, rename, select, and delete projects through the Worker API |
| Editor and file explorer | Partial | Monaco editor and browser file/folder operations; workspace edits are saved in browser storage or an optional local folder, not as server-side project versions |
| AI models and chat | Partial | Model selector and Worker chat/generation endpoints for four providers; provider keys and valid Clerk configuration are required |
| Project and version storage | Partial | Worker stores project metadata and generated version snapshots in KV and R2. The current API reads version files from KV; there are no manual file-save, version-list, or restore endpoints |
| Preview | Partial | Sandpack preview for React/TypeScript-style entries and a sandboxed HTML iframe are wired into the editor; arbitrary frameworks/build systems are not supported |
| FastAPI backend | Experimental | Separate API, orchestration, agent, database, Redis, and Docker scaffolding. It is not connected to the frontend, and some agents and routes are placeholders |
| Production deployment | Not complete | Worker deployment scripts exist, but Cloudflare IDs and Clerk values are placeholders. The frontend has no configured production deployment pipeline |
| Automated tests | Not complete | No application test suite is present. `pytest` currently discovers no project tests |

### Remaining work before calling the product complete

- Persist manual editor file changes and file operations to the Worker, and expose version listing/restoration.
- Persist chat history server-side; the current chat conversation state is held in the browser.
- Configure and verify real Cloudflare resources, Clerk production settings, provider secrets, and a production frontend origin.
- Replace the in-memory Worker rate limiter before relying on it across production Worker isolates.
- Add automated frontend, Worker API, and backend tests; run a full production build and browser smoke test.
- Complete or clearly remove the experimental FastAPI agent/backend features before treating them as supported product functionality.
- Configure and test a production frontend host. The FastAPI backend is a separate deployment and is not required by the current Next.js-to-Worker flow.

## Requirements

- Node.js 20.9 or newer and npm
- A Clerk project for sign-in and authenticated API calls
- One or more AI provider API keys to use chat or code generation
- Cloudflare account only for remote Worker deployment; local Worker development uses Wrangler's local KV/R2 simulation
- Optional: Docker Desktop to run the FastAPI/PostgreSQL/Redis stack
- Optional: Python 3.11 or newer to run the FastAPI backend outside Docker

## Local development commands (PowerShell)

The commands in this section are the local setup and run instructions for the frontend, current Worker API, and optional FastAPI/PostgreSQL/Redis stack. The examples use this checkout path; if you cloned the repository somewhere else, replace it with your repository's full path.

### 1. Install dependencies and configure credentials

```powershell
Set-Location "D:\ComputerScienceProject\DevSphere"
npm ci
npm ci --prefix worker
Copy-Item .env.example .env.local
Copy-Item worker\.dev.vars.example worker\.dev.vars
```

In `.env.local`, set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` from your Clerk project. `NEXT_PUBLIC_API_URL` should be `http://localhost:8787` for local development. The webhook secret is only needed to test the Clerk webhook.

Add the API keys for providers you plan to use to `worker\.dev.vars`:

```dotenv
ANTHROPIC_API_KEY=your_anthropic_key
OPENAI_API_KEY=your_openai_key
GOOGLE_AI_API_KEY=your_google_ai_key
DEEPSEEK_API_KEY=your_deepseek_key
```

In `worker\wrangler.jsonc`, set `CLERK_ISSUER` and `CLERK_JWKS_URL` for your Clerk instance. Do not commit `.env.local`, `worker\.dev.vars`, or real credentials.

### 2. Start the frontend and current API

Open two PowerShell terminals at the repository root.

**Terminal 1 — Cloudflare Worker API:**

```powershell
Set-Location "D:\ComputerScienceProject\DevSphere"
```

On Windows, Wrangler may fail to create its temp directory with an `EIO: i/o error, mkdtemp` error. If that happens, create a writable temp directory and point Wrangler at it before starting:

```powershell
New-Item -ItemType Directory -Path "C:\tmp\wrangler" -Force
$env:WRANGLER_TEMP_DIR="C:\tmp\wrangler"
Remove-Item -Recurse -Force "D:\ComputerScienceProject\DevSphere\worker\.wrangler\tmp" -ErrorAction SilentlyContinue
npm run dev --prefix worker
```

Wrangler runs locally on `http://localhost:8787` and simulates KV and R2; no Cloudflare login or remote resources are needed for local development.

**Terminal 2 — Next.js frontend:**

```powershell
Set-Location "D:\ComputerScienceProject\DevSphere"
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Stop either process with `Ctrl+C`.

### 3. Optional: start PostgreSQL, Redis, and FastAPI manually

The FastAPI backend is experimental, separate from the Worker, and is not currently used by the frontend. The Compose file publishes PostgreSQL on host port `5434` and Redis on `6381`.

Create `backend\.env` once, then edit its connection URLs to use the published host ports:

```powershell
Set-Location "D:\ComputerScienceProject\DevSphere"
Copy-Item .\backend\.env.example .\backend\.env
```

```dotenv
DATABASE_URL=postgresql+psycopg2://devsphere:devsphere@localhost:5434/devsphere
ASYNC_DATABASE_URL=postgresql+asyncpg://devsphere:devsphere@localhost:5434/devsphere
REDIS_URL=redis://localhost:6381/0
```

Open a PowerShell terminal and start PostgreSQL and Redis:

```powershell
Set-Location "D:\ComputerScienceProject\DevSphere\backend"
docker compose up -d db redis
```

In another PowerShell terminal, create the Python environment, install dependencies, and start FastAPI:

```powershell
Set-Location "D:\ComputerScienceProject\DevSphere\backend"
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -c "import app.models.project; from app.core.database import Base, engine; Base.metadata.create_all(bind=engine)"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The `create_all` command is only a local development convenience. There are no checked-in Alembic migrations; do not use it as a production schema migration process. FastAPI docs are at [http://localhost:8000/docs](http://localhost:8000/docs). Stop the API with `Ctrl+C`; stop the database and cache from `backend\` with:

```powershell
Set-Location "D:\ComputerScienceProject\DevSphere\backend"
docker compose down
```

To run all three optional backend services in containers instead, use Docker service names in `backend\.env` (`db:5432` and `redis:6379`), then from `backend\` run:

```powershell
Set-Location "D:\ComputerScienceProject\DevSphere\backend"
docker compose up --build -d
docker compose exec backend python -c "import app.models.project; from app.core.database import Base, engine; Base.metadata.create_all(bind=engine)"
docker compose logs -f backend
```

Stop the containers from `backend\` with:

```powershell
Set-Location "D:\ComputerScienceProject\DevSphere\backend"
docker compose down
```

This Compose setup is for development only; it mounts source code, enables reload, and has development credentials.

### 4. Verify and build

From the repository root:

```powershell
Set-Location "D:\ComputerScienceProject\DevSphere"
Invoke-RestMethod http://localhost:8787/health
curl.exe -i http://localhost:8787/api/projects
npm run typecheck
npm run typecheck --prefix worker
npm run build
```

The health endpoint should return `{"status":"ok"}`. Worker `/api/*` routes require a Clerk bearer token, so the unauthenticated `curl` check should return HTTP 401. To serve the built frontend locally, run `npm start` from the repository root.

There is no configured ESLint script or application-level automated test suite. The chat UI displays responses progressively, but the Worker collects the provider response before returning JSON; chat history is not persisted across reloads.

### Manual smoke test

1. Sign in through Clerk and open `/dashboard`.
2. Create, rename, select, and delete a project.
3. Open a workspace, create/edit files and folders, switch editor tabs, and verify the save status. Browser edits are local to that browser unless you connect a supported local folder.
4. Select a model and send a prompt. With valid Clerk and provider credentials, verify generated files and the project version.
5. Reload the dashboard and verify generated project versions remain available.

## Worker API reference

`GET /` and `GET /health` are public. The application routes below require `Authorization: Bearer <Clerk JWT>`.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/projects` | List the signed-in user's projects |
| POST | `/api/projects` | Create a project |
| GET | `/api/projects/:id` | Get a project owned by the signed-in user |
| GET | `/api/projects/:id/versions/:version` | Read files for a stored version |
| PATCH | `/api/projects/:id` | Rename a project or update its model |
| DELETE | `/api/projects/:id` | Delete a project |
| POST | `/api/generate` | Generate project files with a selected provider |
| POST | `/api/chat` | Chat-assisted generation; returns an explanation and generated files |

The Worker has an in-memory limit of 60 API requests per minute per IP/path key. This state is local to a Worker isolate and is not a distributed production rate limiter.

## Production deployment commands

The current frontend uses the Cloudflare Worker API. The FastAPI/PostgreSQL/Redis stack is a separate experimental backend and is not required for the current app. No frontend hosting provider is configured in this repository, so the frontend commands below build and run the production Next.js server; deploy that server using the commands for your chosen Next.js-compatible host.

### Deploy the current Worker API

Run from the `worker\` directory:

```powershell
Set-Location "D:\ComputerScienceProject\DevSphere\worker"
npm ci
npx wrangler login
npx wrangler kv namespace create METADATA
npx wrangler r2 bucket create devsphere-files
```

Copy the production KV namespace ID returned by Wrangler into `kv_namespaces[0].id` in `wrangler.jsonc`. Replace the preview ID if you use previews. Before deploying, update `FRONTEND_URL`, `CLERK_ISSUER`, and `CLERK_JWKS_URL` in `wrangler.jsonc` to the production frontend origin and production Clerk issuer/JWKS URL. Do not deploy the checked-in development placeholders.

Set only the provider secrets the app will use; Wrangler prompts for each value:

```powershell
Set-Location "D:\ComputerScienceProject\DevSphere\worker"
npx wrangler secret put OPENAI_API_KEY
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put GOOGLE_AI_API_KEY
npx wrangler secret put DEEPSEEK_API_KEY
npm run deploy
```

### Build and run the production frontend

Configure these values in the frontend host's production environment **before building**:

```dotenv
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_production_clerk_publishable_key
CLERK_SECRET_KEY=your_production_clerk_secret_key
NEXT_PUBLIC_API_URL=https://your-deployed-worker-url
```

From the repository root, build and run the production Next.js server:

```powershell
Set-Location "D:\ComputerScienceProject\DevSphere"
npm ci
npm run build
npm start
```

`npm start` runs the built app on port `3000`; terminate it with `Ctrl+C`. For an internet-facing deployment, use a Next.js-compatible host or run this behind a production web server/reverse proxy with HTTPS. Configure the Clerk production URLs and webhook secret in the host if the webhook is enabled. Confirm the Worker's `FRONTEND_URL` exactly matches the deployed frontend origin, and verify `https://your-deployed-worker-url/health`.

### FastAPI, PostgreSQL, and Redis in production (experimental)

The checked-in `backend\docker-compose.yml` is development-only: it uses default database credentials, publishes database/cache ports, mounts the source tree and Docker socket, and enables reload. Do not use it as a production deployment. The backend is not currently production-ready: production migrations and a complete security review are not in place, and the API is not integrated with the current frontend.

If preparing a private staging deployment, provision PostgreSQL and Redis through managed services on a private network, then inject their connection URLs and application secrets through your deployment platform's secret manager. Use `DEBUG=false`, a unique high-entropy `SECRET_KEY`, the actual frontend origin in `FRONTEND_URL`, and only the AI provider keys you need. Do not use the development URLs or credentials from `backend\.env.example`.

For a private staging VM with Python 3.11+, install dependencies and start the API from `backend\` after the service manager or secret manager has supplied the production environment variables:

```powershell
Set-Location "D:\ComputerScienceProject\DevSphere\backend"
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Keep the process behind a TLS-terminating reverse proxy and do not expose it publicly as-is. The backend has no production database migrations or completed authentication/security hardening, so it is not ready for a public production deployment. The development `create_all` command is not a production migration strategy. PostgreSQL and Redis production provisioning and migration commands depend on the selected hosting provider and are not configured in this repository.

## Troubleshooting

### Frontend does not load or hangs

The frontend (Next.js on port 3000) calls the Cloudflare Worker API on port 8787. If the Worker is not running, the frontend appears to hang or fail to load.

**Fix:** Start the Worker first from the repository root:

```powershell
Set-Location "D:\ComputerScienceProject\DevSphere"
$env:WRANGLER_TEMP_DIR="C:\tmp\wrangler"
New-Item -ItemType Directory -Path "C:\tmp\wrangler" -Force
Remove-Item -Recurse -Force "D:\ComputerScienceProject\DevSphere\worker\.wrangler\tmp" -ErrorAction SilentlyContinue
npm run dev --prefix worker
```

Then start the frontend in a separate terminal:

```powershell
Set-Location "D:\ComputerScienceProject\DevSphere"
npm run dev
```

Verify the Worker is reachable:

```powershell
Invoke-RestMethod http://localhost:8787/health
```

Expected response: `{"status":"ok"}`

### Wrangler `EIO: i/o error, mkdtemp` (Windows)

Windows can block Wrangler from creating temp directories under the project path. Set `WRANGLER_TEMP_DIR` to a writable location:

```powershell
$env:WRANGLER_TEMP_DIR="C:\tmp\wrangler"
New-Item -ItemType Directory -Path "C:\tmp\wrangler" -Force
```

### Docker Compose `Bind for 0.0.0.0:5432 failed: port is already allocated`

PostgreSQL port 5432 is already in use on the host. The `docker-compose.yml` publishes PostgreSQL on host port `5434` instead:

```powershell
docker compose down
docker compose up -d db redis
```

Connect from Windows host to `localhost:5434` (PostgreSQL) and `localhost:6381` (Redis). From inside Docker containers, use `db:5432` and `redis:6379`.

### FastAPI `ValueError: Channel name 'checkpoint_id' is reserved`

LangGraph reserves `checkpoint_id` internally. If uvicorn crashes with this error, rename the field to `agent_checkpoint_id` in:

- `backend/app/orchestration/state.py`
- `backend/app/orchestration/graph.py`

### Docker Compose `no such service: redis`

Do not wrap the command in backticks. Run directly from the `backend\` folder:

```powershell
Set-Location "D:\ComputerScienceProject\DevSphere\backend"
docker compose up -d db redis
```

### `docker compose` command not found

Use `docker-compose` (with hyphen) if your Docker Desktop version does not support the `docker compose` plugin:

```powershell
docker-compose up -d db redis
```
