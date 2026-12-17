"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { Code2, Database, Play, StopCircle } from "lucide-react";

interface ToolCallProps {
  name: string;
  status: "pending" | "running" | "completed" | "error";
  input?: Record<string, unknown>;
  output?: string;
  onRetry?: () => void;
  className?: string;
}

export function ToolCall({
  name,
  status,
  input,
  output,
  onRetry,
  className,
}: ToolCallProps) {
  const statusConfig = {
    pending: {
      label: "Pending",
      icon: Play,
      color: "text-primary",
      bg: "bg-primary/10",
      border: "border-primary/20",
    },
    running: {
      label: "Running",
      icon: StopCircle,
      color: "text-primary animate-pulse",
      bg: "bg-primary/10",
      border: "border-primary/20",
    },
    completed: {
      label: "Completed",
      icon: Code2,
      color: "text-primary",
      bg: "bg-primary/10",
      border: "border-primary/20",
    },
    error: {
      label: "Error",
      icon: StopCircle,
      color: "text-muted-foreground",
      bg: "bg-muted",
      border: "border-border",
    },
  };

  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <div
      className={cn(
        "rounded-xl p-4 border shadow-sm",
        config.bg,
        config.border,
        className
      )}
    >
      <div className="flex items-center gap-2 mb-3">
        <div className={`size-6 shrink-0 rounded-lg flex items-center justify-center ${config.color}`}>
          <Icon className="size-3.5" />
        </div>
        <h3 className="text-sm font-semibold">{name}</h3>
        <span
          className={cn(
            "ml-auto text-[10px] font-mono uppercase tracking-wider",
            config.color
          )}
        >
          {config.label}
        </span>
      </div>

      {input && (
        <div className="mb-3">
          <div className="flex items-center gap-1 mb-1">
            <Code2 className="size-3 text-muted-foreground" />
            <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">Input</span>
          </div>
          <pre className="overflow-x-auto rounded-md border border-border bg-background p-2 text-xs text-foreground">
            {JSON.stringify(input, null, 2)}
          </pre>
        </div>
      )}

      {output && (
        <div className="mb-3">
          <div className="flex items-center gap-1 mb-1">
            <Database className="size-3 text-muted-foreground" />
            <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">Output</span>
          </div>
          <pre className="overflow-x-auto rounded-md border border-border bg-background p-2 text-xs text-foreground">
            {output}
          </pre>
        </div>
      )}

      {status === "error" && onRetry && (
        <button
          onClick={onRetry}
          className="text-xs font-medium text-primary transition-colors hover:text-primary/80"
        >
          Retry
        </button>
      )}
    </div>
  );
}