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

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787";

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
    throw new Error(errorBody.error || `API error: ${response.status}`);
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
  list: () => get<{ projects: Project[] }>("/api/projects"),
  create: (body: { name: string; model?: string }) =>
    post<{ project: Project }>("/api/projects", body),
  get: (id: string) => get<{ project: Project }>(`/api/projects/${id}`),
  getFiles: (id: string, version: number) =>
    get<{ files: ProjectFile[] }>(`/api/projects/${id}/versions/${version}`),
  update: (id: string, body: { name?: string; model?: string }) =>
    patch<{ project: Project }>(`/api/projects/${id}`, body),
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
