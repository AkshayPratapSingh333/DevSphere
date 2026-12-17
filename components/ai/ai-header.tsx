"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { Sparkles, Bot, Cpu, ShieldCheck, Rocket } from "lucide-react";

interface AIHeaderProps {
  title?: string;
  subtitle?: string;
  status?: "idle" | "thinking" | "generating" | "complete" | "error";
  onSettings?: () => void;
  className?: string;
}

export function AIHeader({
  title = "AI Workspace",
  subtitle,
  status = "idle",
  onSettings,
  className,
}: AIHeaderProps) {
  const statusConfig = {
    idle: { label: "Idle", color: "text-muted-foreground", dot: "bg-muted-foreground/40" },
    thinking: {
      label: "Thinking",
      color: "text-primary",
      dot: "bg-primary/60 animate-pulse",
    },
    generating: {
      label: "Generating",
      color: "text-primary",
      dot: "bg-primary/60 animate-pulse",
    },
    complete: {
      label: "Complete",
      color: "text-primary",
      dot: "bg-primary/60",
    },
    error: {
      label: "Error",
      color: "text-primary",
      dot: "bg-primary/60",
    },
  };

  const config = statusConfig[status];

  return (
    <div
      className={cn(
        "flex items-center justify-between border-b border-border bg-card px-6 py-4",
        className
      )}
    >
      <div className="flex items-center gap-3">
        <div className="flex size-8 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
          <Sparkles className="size-4" />
        </div>
        <div>
          <h2 className="text-lg font-bold tracking-tight">{title}</h2>
          {subtitle && (
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1.5">
          <div className={`size-2 rounded-full ${config.dot}`} />
          <span className={`text-xs font-medium ${config.color}`}>
            {config.label}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="h-6 w-px bg-border" />
          <button
            onClick={onSettings}
            className="size-6 rounded-lg p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label="Settings"
          >
            <Cpu className="size-4" />
          </button>
          <button
            className="size-6 rounded-lg p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label="Security"
          >
            <ShieldCheck className="size-4" />
          </button>
          <button
            className="size-6 rounded-lg p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label="Deploy"
          >
            <Rocket className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}