"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { CreateProjectDialog } from "@/components/dashboard/create-project-dialog";
import { WorkspaceNavbar } from "@/components/dashboard/workspace-navbar";
import { VSCodeEnv } from "@/components/vscode-env";
import { Button } from "@/components/ui/button";
import { projectsApi } from "@/app/lib/api";
import type { Project, ProjectFile } from "@/types/project";

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export default function DashboardPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [projectFiles, setProjectFiles] = useState<ProjectFile[] | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const selectedProjectId = selectedProject?.id;
  const selectedProjectVersion = selectedProject?.currentVersion;

  useEffect(() => {
    async function loadProjects() {
      try {
        const data = await projectsApi.list();
        const requestedProjectId = new URLSearchParams(
          window.location.search
        ).get("projectId");
        const requestedProject = data.projects.find(
          (project) => project.id === requestedProjectId
        );
        setProjects(data.projects);
        setSelectedProject(
          (current) => current ?? requestedProject ?? data.projects[0] ?? null
        );
      } catch (loadError) {
        setError(getErrorMessage(loadError, "Failed to load projects"));
      } finally {
        setLoading(false);
      }
    }

    void loadProjects();
  }, []);

  useEffect(() => {
    if (!selectedProjectId) {
      setProjectFiles(null);
      return;
    }

    let cancelled = false;
    setProjectFiles(null);
    setError("");
    projectsApi
      .getFiles(selectedProjectId, selectedProjectVersion)
      .then(({ files }) => {
        if (!cancelled) {
          setProjectFiles(files);
          setError("");
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setProjectFiles([]);
          setError(getErrorMessage(loadError, "Failed to load project files"));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedProjectId, selectedProjectVersion]);

  async function handleCreate(name: string) {
    try {
      const data = await projectsApi.create({ name });
      setProjects((current) => [...current, data.project]);
      setSelectedProject(data.project);
      setError("");
    } catch (createError) {
      const message = getErrorMessage(createError, "Failed to create project");
      setError(message);
      throw createError;
    }
  }

  async function handleRename(id: string, newName: string) {
    try {
      const data = await projectsApi.update(id, { name: newName });
      setProjects((current) =>
        current.map((project) => (project.id === id ? data.project : project))
      );
      setSelectedProject((current) =>
        current?.id === id ? data.project : current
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
      const remaining = projects.filter((project) => project.id !== id);
      setProjects(remaining);
      setSelectedProject((selected) =>
        selected?.id === id ? remaining[0] ?? null : selected
      );
      setError("");
    } catch (deleteError) {
      setError(getErrorMessage(deleteError, "Failed to delete project"));
      throw deleteError;
    }
  }

  function handleProjectUpdate(updatedProject: Project) {
    if (!updatedProject?.id) return;
    setProjects((current) =>
      current.map((project) =>
        project.id === updatedProject.id ? updatedProject : project
      )
    );
    setSelectedProject((current) =>
      current?.id === updatedProject.id ? updatedProject : current
    );
  }

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-background text-foreground">
      <WorkspaceNavbar
        projectName={selectedProject?.name}
        projects={projects}
        selectedProjectId={selectedProject?.id}
        onSelectProject={(project) => setSelectedProject(project)}
        onRenameProject={handleRename}
        onDeleteProject={handleDelete}
        isDark={isDark}
        onCreateProject={() => setCreateDialogOpen(true)}
        onToggleTheme={() => setTheme(isDark ? "light" : "dark")}
      />

      <main className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
        {error && (
          <p
            role="alert"
            className="absolute left-3 right-3 top-2 z-20 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        {loading ? (
          <p className="p-6 text-sm text-muted-foreground">
            Loading projects…
          </p>
        ) : projects.length === 0 && error ? (
          <p className="p-6 text-sm text-muted-foreground">
            Projects could not be loaded.
          </p>
        ) : projects.length === 0 ? (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center p-8 text-center">
            <h3 className="text-base font-semibold">No projects yet</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Create a project to start a workspace.
            </p>
            <Button className="mt-4" onClick={() => setCreateDialogOpen(true)}>
              <Plus aria-hidden="true" />
              Create project
            </Button>
          </div>
        ) : selectedProject ? (
          <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
            {projectFiles ? (
              <VSCodeEnv
                key={`${selectedProject.id}:${selectedProject.currentVersion}`}
                projectId={selectedProject.id}
                projectVersion={selectedProject.currentVersion}
                projectName={selectedProject.name}
                initialFiles={projectFiles}
                onProjectUpdate={handleProjectUpdate}
              />
            ) : (
              <p className="p-6 text-sm text-muted-foreground">
                {error
                  ? "Project files could not be loaded."
                  : "Loading project files…"}
              </p>
            )}
          </div>
        ) : null}
      </main>

      <CreateProjectDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onCreate={handleCreate}
      />
    </div>
  );
}
