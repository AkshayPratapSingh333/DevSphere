"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface StreamingTextProps {
  text: string;
  isStreaming?: boolean;
  className?: string;
}

export function StreamingText({
  text,
  isStreaming = false,
  className,
}: StreamingTextProps) {
  return (
    <div className={cn("whitespace-pre-wrap break-words", className)}>
      {text}
      {isStreaming && (
        <span className="terminal-cursor" aria-label="Response is streaming">
          ▍
        </span>
      )}
    </div>
  );
}