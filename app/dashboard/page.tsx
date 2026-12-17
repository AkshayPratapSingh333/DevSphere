"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Boxes,
  Clock3,
  FolderKanban,
  Layers3,
} from "lucide-react";
import { CreateProjectDialog } from "@/components/dashboard/create-project-dialog";
import { ProjectCard } from "@/components/dashboard/project-card";
import { WorkspaceNavbar } from "@/components/dashboard/workspace-navbar";
import { projectsApi } from "@/app/lib/api";
import { useTheme } from "@/components/theme-provider";
import type { Project } from "@/types/project";

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function formatUpdatedAt(value?: string) {
  if (!value) return "No activity yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function DashboardPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  useEffect(() => {
    projectsApi
      .list()
      .then(({ projects: loadedProjects }) => {
        setProjects(loadedProjects);
        setError("");
      })
      .catch((loadError: unknown) => {
        setError(getErrorMessage(loadError, "Failed to load projects"));
      })
      .finally(() => setLoading(false));
  }, []);

  const sortedProjects = [...projects].sort(
    (left, right) =>
      new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
  );
  const modelsUsed = [...new Set(projects.map((project) => project.model))];
  const versionsTracked = projects.reduce(
    (total, project) =>
      total + (project.currentVersion ?? (project as unknown as { current_version?: number }).current_version ?? 0) + 1,
    0
  );

  async function handleCreate(name: string) {
    try {
      const { project } = await projectsApi.create({ name });
      setProjects((current) => [...current, project]);
      setError("");
      router.push(`/workspace?projectId=${encodeURIComponent(project.id)}`);
    } catch (createError) {
      setError(getErrorMessage(createError, "Failed to create project"));
      throw createError;
    }
  }

  async function handleRename(id: string, newName: string) {
    try {
      const { project } = await projectsApi.update(id, { name: newName });
      setProjects((current) =>
        current.map((item) => (item.id === id ? project : item))
      );
      setError("");
    } catch (renameError) {
      setError(getErrorMessage(renameError, "Failed to rename project"));
      throw renameError;
    }
  }

  async function handleDelete(id: string) {
    try {
      await projectsApi.remove(id);
      setProjects((current) => current.filter((project) => project.id !== id));
      setError("");
    } catch (deleteError) {
      setError(getErrorMessage(deleteError, "Failed to delete project"));
      throw deleteError;
    }
  }

  const latestActivity = sortedProjects[0]?.updatedAt;

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-background text-foreground">
      <WorkspaceNavbar
        isDark={isDark}
        onCreateProject={() => setCreateDialogOpen(true)}
        onToggleTheme={() => setTheme(isDark ? "light" : "dark")}
      />

      <main className="min-h-0 flex-1 overflow-y-auto">
        <section className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 md:p-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              A summary of your projects, models, and version activity.
            </p>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <article className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs">Projects</span>
                <FolderKanban className="size-4" aria-hidden="true" />
              </div>
              <p className="mt-3 text-2xl font-semibold">{projects.length}</p>
            </article>
            <article className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs">Versions tracked</span>
                <Layers3 className="size-4" aria-hidden="true" />
              </div>
              <p className="mt-3 text-2xl font-semibold">{versionsTracked}</p>
            </article>
            <article className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs">Models in use</span>
                <Boxes className="size-4" aria-hidden="true" />
              </div>
              <p className="mt-3 text-2xl font-semibold">{modelsUsed.length}</p>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {modelsUsed.length > 0 ? modelsUsed.join(", ") : "No models used"}
              </p>
            </article>
            <article className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs">Latest activity</span>
                {latestActivity ? (
                  <Clock3 className="size-4" aria-hidden="true" />
                ) : (
                  <Activity className="size-4" aria-hidden="true" />
                )}
              </div>
              <p className="mt-3 text-sm font-medium">
                {formatUpdatedAt(latestActivity)}
              </p>
              {sortedProjects[0] && (
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {sortedProjects[0].name}
                </p>
              )}
            </article>
          </div>

          <section aria-labelledby="project-history-heading">
            <div className="mb-3">
              <h2
                id="project-history-heading"
                className="text-base font-semibold"
              >
                Project history
              </h2>
              <p className="text-xs text-muted-foreground">
                Select a project to open it in the workspace. Rename or delete
                projects from their cards.
              </p>
            </div>

            {loading ? (
              <p className="py-6 text-sm text-muted-foreground">
                Loading project history…
              </p>
            ) : projects.length === 0 ? (
              <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-border p-8 text-center">
                <h3 className="text-base font-semibold">No projects yet</h3>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  Create a project to start building in your workspace.
                </p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {sortedProjects.map((project) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    isSelected={false}
                    onSelect={() =>
                      router.push(
                        `/workspace?projectId=${encodeURIComponent(project.id)}`
                      )
                    }
                    onRename={handleRename}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            )}
          </section>
        </section>
      </main>

      <CreateProjectDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onCreate={handleCreate}
      />
    </div>
  );
}
