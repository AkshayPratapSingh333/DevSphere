import type { Project, ProjectFile, Version } from "@/types/project";
/**
 * app/lib/api.ts
 *
 * API client for connecting the Next.js frontend to the DevSphere Cloudflare Worker.
 * Automatically attaches the Clerk JWT to every request so the Worker can
 * authenticate and scope data to the current user.
 *
 * Base URL is read from NEXT_PUBLIC_API_URL (defaults to http://localhost:8787).
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

/**
 * Gets the current Clerk session token.
 * Returns null if the user is not signed in.
 */
async function getToken(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const { getToken: getClerkToken } = await import("@clerk/nextjs");
  return getClerkToken() ?? null;
}

/**
 * Request helper that attaches the Clerk JWT as a Bearer token.
 */
async function request(
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  const token = await getToken();

  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  if (token) {
    (headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.detail || errorBody.error || `API error: ${response.status}`);
  }

  return response;
}

/**
 * GET helper — returns parsed JSON body.
 */
export async function get<T>(path: string): Promise<T> {
  const response = await request(path, { method: "GET" });
  return response.json();
}

/**
 * POST helper — sends JSON body, returns parsed JSON response.
 */
export async function post<T>(
  path: string,
  body: unknown
): Promise<T> {
  const response = await request(path, {
    method: "POST",
    body: JSON.stringify(body),
  });
  return response.json();
}

/**
 * PATCH helper — sends JSON body, returns parsed JSON response.
 */
export async function patch<T>(path: string, body: unknown): Promise<T> {
  const response = await request(path, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
  return response.json();
}

/**
 * DELETE helper — returns parsed JSON response.
 */
export async function del<T>(path: string): Promise<T> {
  const response = await request(path, { method: "DELETE" });
  return response.json();
}

/**
 * API methods scoped to projects.
 */
export const projectsApi = {
  list: async (): Promise<{ projects: Project[] }> => {
    const data = await get<{ projects?: Project[] } | Project[]>("/api/projects");
    return Array.isArray(data) ? { projects: data } : { projects: data.projects ?? [] };
  },
  create: async (body: { name: string; model?: string }): Promise<{ project: Project }> => {
    const data = await post<{ project?: Project } | Project>("/api/projects", body);
    return "project" in data && data.project ? { project: data.project } : { project: data as Project };
  },
  get: async (id: string): Promise<{ project: Project }> => {
    const data = await get<{ project?: Project } | Project>(`/api/projects/${id}`);
    return "project" in data && data.project ? { project: data.project } : { project: data as Project };
  },
  getFiles: async (id: string, _version?: number): Promise<{ files: ProjectFile[] }> => {
    const data = await get<{ files?: ProjectFile[] } | ProjectFile[]>(`/api/files/${id}`);
    return Array.isArray(data) ? { files: data } : { files: data.files ?? [] };
  },
  saveFile: (projectId: string, path: string, content: string): Promise<ProjectFile> =>
    post<ProjectFile>("/api/files", { project_id: projectId, path, content }),
  deleteFile: (projectId: string, path: string): Promise<void> => {
    const encodedPath = path.split("/").map(encodeURIComponent).join("/");
    return request(`/api/files/${projectId}/${encodedPath}`, { method: "DELETE" }).then(() => undefined);
  },
  update: async (id: string, body: { name?: string; model?: string }): Promise<{ project: Project }> => {
    const data = await patch<{ project?: Project } | Project>(`/api/projects/${id}`, body);
    return "project" in data && data.project ? { project: data.project } : { project: data as Project };
  },
  remove: (id: string) => del<{ ok: boolean }>(`/api/projects/${id}`),
};

/**
 * API methods scoped to AI generation.
 */
export const generationApi = {
  generate: (body: {
    projectId?: string;
    prompt: string;
    modelId?: string;
  }) => post<{ project: Project; version: Version; generatedFiles: any[] }>(
    "/api/generate",
    body
  ),
};

/**
 * API methods scoped to chat.
 */
export const chatApi = {
  history: (projectId: string) =>
    get<{
      projectId: string;
      conversationId: string | null;
      messages: Array<{ role: "user" | "assistant"; content: string; createdAt?: string | null }>;
    }>(`/api/chat/${projectId}`),
  chat: (body: {
    projectId?: string;
    prompt: string;
    modelId?: string;
    conversationId?: string;
  }) => post<{ project: Project; version: Version; generatedFiles: any[]; explanation: string; conversationId: string }>(
    "/api/chat",
    body
  ),
};

/**
 * API methods scoped to sandboxed code execution.
 */
export const executionApi = {
  run: (body: { projectId: string; command: string; language?: string; timeout?: number }) =>
    post<{ stdout: string; stderr: string; exitCode: number; durationMs?: number }>(
      "/api/execute",
      body
    ),
};

/**
 * API methods scoped to Git version control (commits, diffs, rollback).
 */
export const gitApi = {
  history: (projectId: string) =>
    get<{ commits: Array<{ hash: string; message: string; author: string; date: string }> }>(
      `/api/git/${projectId}/history`
    ),
  diff: (projectId: string, fromRef: string, toRef = "HEAD") =>
    get<{ diff: string }>(`/api/git/${projectId}/diff?from=${encodeURIComponent(fromRef)}&to=${encodeURIComponent(toRef)}`),
  commit: (projectId: string, message: string) =>
    post<{ hash: string; message: string }>(`/api/git/${projectId}/commit`, { message }),
  rollback: (projectId: string, commitHash: string) =>
    post<{ ok: boolean; hash: string }>(`/api/git/${projectId}/rollback`, { commitHash }),
};

/**
 * API methods scoped to automated testing.
 */
export const testingApi = {
  run: (projectId: string, framework = "pytest") =>
    post<{ passed: number; failed: number; output: string; coverage?: number }>(
      `/api/testing/${projectId}/run`,
      { framework }
    ),
};

/**
 * API methods scoped to security scanning (Bandit, pip-audit).
 */
export const securityApi = {
  scan: (projectId: string) =>
    post<{
      issues: Array<{ severity: string; title: string; file?: string; line?: number; description: string }>;
      summary: { high: number; medium: number; low: number };
    }>(`/api/security/${projectId}/scan`, {}),
};

/**
 * API methods scoped to available LLM models.
 */
export const modelsApi = {
  list: () =>
    get<{ models: Array<{ id: string; name: string; provider: string }> }>("/api/models"),
};
