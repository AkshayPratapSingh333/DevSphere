"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { Sparkles, ChevronDown, Check } from "lucide-react";

interface ModelPillProps {
  model: { id: string; name: string; provider: string; creditCost: number };
  onSelect?: () => void;
  isOpen?: boolean;
  className?: string;
}

export function ModelPill({
  model,
  onSelect,
  isOpen = false,
  className,
}: ModelPillProps) {
  return (
    <button
      onClick={onSelect}
      className={cn(
        "flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium",
        "glass-control text-foreground hover:text-primary border-border hover:border-primary/40",
        "transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
        "focus-visible:ring-1 focus-visible:ring-ring",
        className
      )}
      aria-haspopup="listbox"
      aria-expanded={isOpen}
    >
      <Sparkles className="size-3 text-primary" />
      <span>{model.name}</span>
      {model.creditCost > 1 && (
        <span className="text-[10px] text-muted-foreground tabular-nums">
          {model.creditCost}c
        </span>
      )}
      <ChevronDown className="size-3 text-muted-foreground" />
    </button>
  );
}