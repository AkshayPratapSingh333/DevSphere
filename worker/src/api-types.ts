/**
 * worker/src/api-types.ts
 *
 * Shared KV key constants used across the DevSphere Worker API.
 * Type interfaces live in worker/src/types/project.ts.
 */

export interface Project {
  id: string;
  userId: string;
  name: string;
  model: string;
  currentVersion: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * KV key prefixes used across the Worker.
 */
export const KV_KEYS = {
  project: (id: string) => `project:${id}`,
  userProjects: (userId: string) => `user:${userId}:projects`,
  userCredits: (userId: string) => `user:${userId}:credits`,
  versionMeta: (projectId: string, versionNumber: number) =>
    `project:${projectId}:v${versionNumber}:meta`,
  versionFiles: (projectId: string, versionNumber: number) =>
    `project:${projectId}:v${versionNumber}:files`,
} as const;
