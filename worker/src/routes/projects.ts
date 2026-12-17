/**
 * worker/src/routes/projects.ts
 *
 * Project CRUD API for the DevSphere Worker.
 *
 * Projects are stored in Cloudflare KV:
 *   - `project:{id}`        -> full Project JSON
 *   - `user:{userId}:projects` -> array of Project summaries owned by the user
 *
 * All routes require a valid Clerk JWT (see middleware/auth.ts).
 */

import { Hono } from "hono";
import { nanoid } from "nanoid";
import { type Env, type AppVariables } from "../types";
import { KV_KEYS } from "../api-types";
import { type Project, type ProjectFile, type Version } from "../types/project";
import { authMiddleware } from "../middleware/auth";

const projects = new Hono<{ Bindings: Env; Variables: AppVariables }>();

function isProject(value: unknown): value is Project {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.id === "string" &&
    typeof p.userId === "string" &&
    typeof p.name === "string" &&
    typeof p.model === "string" &&
    typeof p.currentVersion === "number" &&
    typeof p.createdAt === "string" &&
    typeof p.updatedAt === "string"
  );
}

/** GET /api/projects — list the authenticated user's projects */
projects.get("/", authMiddleware, async (c) => {
  const userId = c.get("userId");
  const stored = await c.env.METADATA.get(KV_KEYS.userProjects(userId));
  const list: Project[] = stored ? JSON.parse(stored) : [];
  return c.json({ projects: list });
});

/** POST /api/projects — create a new project */
projects.post("/", authMiddleware, async (c) => {
  const userId = c.get("userId");
  const body = await c.req.json<{ name?: string; model?: string }>();
  const name = (body.name || "").trim();
  if (!name) {
    return c.json({ error: "Project name is required" }, 400);
  }
  if (name.length > 100) {
    return c.json({ error: "Project name must be under 100 characters" }, 400);
  }

  const id = nanoid();
  const now = new Date().toISOString();
  const project: Project = {
    id,
    userId,
    name,
    model: body.model || "gpt-4o-mini",
    currentVersion: 0,
    createdAt: now,
    updatedAt: now,
  };

  await c.env.METADATA.put(KV_KEYS.project(id), JSON.stringify(project));

  const key = KV_KEYS.userProjects(userId);
  const stored = await c.env.METADATA.get(key);
  const list: Project[] = stored ? JSON.parse(stored) : [];
  list.push(project);
  await c.env.METADATA.put(key, JSON.stringify(list));

  return c.json({ project }, 201);
});

/** GET /api/projects/:id — get a single project by id */
projects.get("/:id", authMiddleware, async (c) => {
  const userId = c.get("userId");
  const id = c.req.param("id");
  const stored = await c.env.METADATA.get(KV_KEYS.project(id));
  if (!stored) {
    return c.json({ error: "Project not found" }, 404);
  }
  const project: Project = JSON.parse(stored);
  if (!isProject(project) || project.userId !== userId) {
    return c.json({ error: "Forbidden" }, 403);
  }
  return c.json({ project });
});

/** GET /api/projects/:id/versions/:version — get files for a project version */
projects.get("/:id/versions/:version", authMiddleware, async (c) => {
  const userId = c.get("userId");
  const id = c.req.param("id");
  const version = Number(c.req.param("version"));
  if (!Number.isInteger(version) || version < 0) {
    return c.json({ error: "Invalid version number" }, 400);
  }

  const storedProject = await c.env.METADATA.get(KV_KEYS.project(id));
  if (!storedProject) {
    return c.json({ error: "Project not found" }, 404);
  }
  const project: Project = JSON.parse(storedProject);
  if (!isProject(project) || project.userId !== userId) {
    return c.json({ error: "Forbidden" }, 403);
  }
  if (version > project.currentVersion) {
    return c.json({ error: "Project version not found" }, 404);
  }

  const storedFiles = await c.env.METADATA.get(KV_KEYS.versionFiles(id, version));
  if (storedFiles) {
    const files: ProjectFile[] = JSON.parse(storedFiles);
    return c.json({ files });
  }

  const storedVersion = await c.env.METADATA.get(KV_KEYS.versionMeta(id, version));
  if (!storedVersion) {
    return version === 0
      ? c.json({ files: [] as ProjectFile[] })
      : c.json({ error: "Project version not found" }, 404);
  }
  const snapshot: Version = JSON.parse(storedVersion);
  const files = snapshot.files;
  return c.json({ files });
});

/** PATCH /api/projects/:id — rename/update a project */
projects.patch("/:id", authMiddleware, async (c) => {
  const userId = c.get("userId");
  const id = c.req.param("id");
  const stored = await c.env.METADATA.get(KV_KEYS.project(id));
  if (!stored) {
    return c.json({ error: "Project not found" }, 404);
  }
  const project: Project = JSON.parse(stored);
  if (!isProject(project) || project.userId !== userId) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const body = await c.req.json<{ name?: string; model?: string }>();
  const now = new Date().toISOString();
  if (body.name !== undefined) {
    const name = body.name.trim();
    if (!name) {
      return c.json({ error: "Project name cannot be empty" }, 400);
    }
    if (name.length > 100) {
      return c.json({ error: "Project name must be under 100 characters" }, 400);
    }
    project.name = name;
  }
  if (body.model !== undefined) {
    project.model = body.model;
  }
  project.updatedAt = now;

  await c.env.METADATA.put(KV_KEYS.project(id), JSON.stringify(project));

  // Refresh the entry in the user's project list
  const listKey = KV_KEYS.userProjects(userId);
  const listStored = await c.env.METADATA.get(listKey);
  const list: Project[] = listStored ? JSON.parse(listStored) : [];
  const idx = list.findIndex((p) => p.id === id);
  if (idx !== -1) {
    list[idx] = project;
    await c.env.METADATA.put(listKey, JSON.stringify(list));
  }

  return c.json({ project });
});

/** DELETE /api/projects/:id — delete a project */
projects.delete("/:id", authMiddleware, async (c) => {
  const userId = c.get("userId");
  const id = c.req.param("id");
  const stored = await c.env.METADATA.get(KV_KEYS.project(id));
  if (!stored) {
    return c.json({ error: "Project not found" }, 404);
  }
  const project: Project = JSON.parse(stored);
  if (!isProject(project) || project.userId !== userId) {
    return c.json({ error: "Forbidden" }, 403);
  }

  await c.env.METADATA.delete(KV_KEYS.project(id));

  // Remove from the user's project list
  const listKey = KV_KEYS.userProjects(userId);
  const listStored = await c.env.METADATA.get(listKey);
  if (listStored) {
    const list: Project[] = JSON.parse(listStored);
    const filtered = list.filter((p) => p.id !== id);
    await c.env.METADATA.put(listKey, JSON.stringify(filtered));
  }

  return c.json({ ok: true });
});

export default projects;
