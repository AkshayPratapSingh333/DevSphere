"use client";

import { useState } from "react";
import { FileCode } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Project } from "@/types/project";

interface ProjectCardProps {
  project: Project;
  isSelected: boolean;
  onSelect: () => void;
  onRename: (id: string, newName: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function ProjectCard({ project, isSelected, onSelect, onRename, onDelete }: ProjectCardProps) {
  const [renameName, setRenameName] = useState(project.name);
  const [renameOpen, setRenameOpen] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const handleRenameSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!renameName.trim()) {
      setError("Project name is required");
      return;
    }
    try {
      await onRename(project.id, renameName.trim());
      setRenameOpen(false);
    } catch (err: any) {
      setError(err.message || "Failed to rename project");
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete project "${project.name}"? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      await onDelete(project.id);
    } catch (err: any) {
      setError(err.message || "Failed to delete project");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className={cn(
        "group relative p-4 rounded-xl border transition-all hover:border-primary/40 cursor-pointer",
        isSelected
          ? "bg-primary/5 border-primary shadow-[0_0_20px_rgba(196,160,90,0.1)]"
          : "bg-card border-border"
      )}
      onClick={onSelect}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <FileCode className="size-4 text-muted-foreground group-hover:text-primary" />
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
            {project.name}
          </span>
          {isSelected && (
            <span
              className="size-1.5 shrink-0 rounded-full bg-primary"
              aria-label="Active project"
              title="Active project"
            />
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5 opacity-100 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100">
          <button
            onClick={(e) => { e.stopPropagation(); setRenameName(project.name); setRenameOpen(true); }}
            className="p-1.5 rounded-md text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
            aria-label="Rename project"
            title="Rename project"
          >
            <span className="sr-only">Edit</span>
            <span className="text-base leading-none">✎</span>
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); handleDelete(); }}
            className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-muted transition-colors"
            aria-label="Delete project"
            title="Delete project"
          >
            <span className="sr-only">Delete</span>
            <span className="text-base leading-none">×</span>
          </button>
        </div>
      </div>

      <div className="space-y-1 text-xs text-muted-foreground">
        <div className="flex items-center gap-1">
          <span className="font-mono">
            v{project.currentVersion ?? (project as unknown as { current_version?: number }).current_version ?? 0}
          </span>
          <span>·</span>
          <span>
            {(() => {
              const raw = project.updatedAt ?? (project as unknown as { updated_at?: string }).updated_at;
              if (!raw) return "Just now";
              const d = new Date(raw);
              return Number.isNaN(d.getTime()) ? "Just now" : d.toLocaleDateString();
            })()}
          </span>
        </div>
      </div>

      {renameOpen && (
        <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Rename Project</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleRenameSubmit} className="space-y-4">
              <label htmlFor="rename-name" className="text-sm font-medium">New name</label>
              <Input
                id="rename-name"
                value={renameName}
                onChange={(e) => setRenameName(e.target.value)}
                className="font-mono text-xs"
              />
              {error && <p className="text-xs text-destructive">{error}</p>}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setRenameOpen(false)} disabled={deleting}>
                  Cancel
                </Button>
                <Button type="submit" disabled={!renameName.trim() || deleting}>
                  {deleting ? "Deleting…" : "Rename"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
