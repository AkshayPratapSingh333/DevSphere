"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  ChevronDown,
  Code2,
  FileCode2,
  FolderKanban,
  LayoutDashboard,
  Moon,
  Plus,
  Sun,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ProjectCard } from "@/components/dashboard/project-card";
import type { Project } from "@/types/project";

interface WorkspaceNavbarProps {
  projectName?: string;
  projects?: Project[];
  selectedProjectId?: string;
  onSelectProject?: (project: Project) => void;
  onRenameProject?: (id: string, newName: string) => Promise<void>;
  onDeleteProject?: (id: string) => Promise<void>;
  isDark: boolean;
  onCreateProject: () => void;
  onToggleTheme: () => void;
}

export function WorkspaceNavbar({
  projectName,
  projects,
  selectedProjectId,
  onSelectProject,
  onRenameProject,
  onDeleteProject,
  isDark,
  onCreateProject,
  onToggleTheme,
}: WorkspaceNavbarProps) {
  const pathname = usePathname();
  const isDashboard = pathname === "/dashboard";
  const [projectsOpen, setProjectsOpen] = useState(false);
  const projectsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!projectsOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !projectsMenuRef.current?.contains(event.target)
      ) {
        setProjectsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setProjectsOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [projectsOpen]);

  const showProjectsMenu =
    projects !== undefined &&
    onSelectProject !== undefined &&
    onRenameProject !== undefined &&
    onDeleteProject !== undefined;

  return (
    <header className="relative z-30 flex h-14 shrink-0 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          href="/"
          aria-label="DevSphere home"
          className="text-lg font-bold tracking-tight"
        >
          DevSphere
        </Link>
        <nav className="flex items-center gap-1" aria-label="Main navigation">
          <Link
            href="/dashboard"
            className={cn(
              buttonVariants({
                variant: isDashboard ? "secondary" : "ghost",
                size: "sm",
              })
            )}
            aria-current={isDashboard ? "page" : undefined}
          >
            <LayoutDashboard aria-hidden="true" />
            <span>Dashboard</span>
          </Link>
          <Link
            href="/workspace"
            className={cn(
              buttonVariants({
                variant: isDashboard ? "ghost" : "secondary",
                size: "sm",
              })
            )}
            aria-current={!isDashboard ? "page" : undefined}
          >
            <Code2 aria-hidden="true" />
            <span>Workspace</span>
          </Link>
          {showProjectsMenu && (
            <div ref={projectsMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setProjectsOpen((open) => !open)}
                className={cn(
                  buttonVariants({
                    variant: projectsOpen ? "secondary" : "ghost",
                    size: "sm",
                  })
                )}
                aria-expanded={projectsOpen}
                aria-controls="workspace-projects-menu"
              >
                <FolderKanban aria-hidden="true" />
                <span>Projects</span>
                <ChevronDown className="size-3.5" aria-hidden="true" />
              </button>
              {projectsOpen && (
                <section
                  id="workspace-projects-menu"
                  className="absolute left-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-xl"
                  aria-label="Your projects"
                >
                  <div className="border-b border-border px-4 py-3">
                    <h2 className="text-sm font-semibold">Your projects</h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Select a project to open its workspace.
                    </p>
                  </div>
                  <div className="max-h-[min(70vh,32rem)] space-y-2 overflow-y-auto p-3">
                    {projects.length === 0 ? (
                      <p className="px-1 py-3 text-sm text-muted-foreground">
                        No projects yet. Create one to get started.
                      </p>
                    ) : (
                      projects
                        .filter((project): project is Project => Boolean(project?.id))
                        .map((project) => (
                        <ProjectCard
                          key={project.id}
                          project={project}
                          isSelected={selectedProjectId === project.id}
                          onSelect={() => {
                            onSelectProject(project);
                            setProjectsOpen(false);
                          }}
                          onRename={onRenameProject}
                          onDelete={onDeleteProject}
                        />
                      ))
                    )}
                  </div>
                </section>
              )}
            </div>
          )}
        </nav>
      </div>

      {projectName && (
        <div
          className="pointer-events-none absolute left-1/2 hidden max-w-[24vw] -translate-x-1/2 items-center gap-2 xl:flex"
          title={projectName}
        >
          <FileCode2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="truncate text-sm font-medium">{projectName}</span>
        </div>
      )}

      <div className="flex items-center gap-1 sm:gap-2">
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg px-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground sm:px-3"
          aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
        >
          {isDark ? (
            <Sun className="size-4" aria-hidden="true" />
          ) : (
            <Moon className="size-4" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{isDark ? "Light" : "Dark"}</span>
        </button>

        <button
          type="button"
          onClick={onCreateProject}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 sm:px-3"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">New project</span>
        </button>
      </div>
    </header>
  );
}
