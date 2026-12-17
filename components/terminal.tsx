"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ProjectFile } from "@/types/project";

interface TerminalProps {
  files: ProjectFile[];
  folders: string[];
  workspaceName: string;
  onClose: () => void;
}

export function Terminal({ files, folders, workspaceName, onClose }: TerminalProps) {
  const [commands, setCommands] = useState<string[]>([
    "DevSphere workspace terminal",
    "Virtual shell: commands do not execute on your computer. Type help for available commands.",
    "",
  ]);
  const [input, setInput] = useState("");
  const terminalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const rootEntries = useMemo(() => {
    const entries = new Set<string>();
    for (const folder of folders) {
      entries.add(`${folder.split("/")[0]}/`);
    }
    for (const file of files) {
      const rootEntry = file.path.split("/")[0];
      entries.add(file.path.includes("/") ? `${rootEntry}/` : rootEntry);
    }
    return [...entries].sort((a, b) => a.localeCompare(b));
  }, [files, folders]);

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [commands]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const command = input.trim();
    if (!command) return;

    const output = simulateCommand(command);
    if (command.toLowerCase() === "clear") {
      setCommands([]);
    } else {
      setCommands((current) => [
        ...current,
        `$ ${command}`,
        ...(output ? [output] : []),
        "",
      ]);
    }
    setInput("");
    inputRef.current?.focus();
  };

  const simulateCommand = (command: string) => {
    switch (command.toLowerCase()) {
      case "help":
        return "Available commands: help, ls, pwd, clear";
      case "ls":
        return rootEntries.length > 0 ? rootEntries.join("  ") : "(empty workspace)";
      case "pwd":
        return `/workspace/${workspaceName}`;
      default:
        return `Command not available in the virtual terminal: ${command}`;
    }
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-background font-mono text-xs text-foreground">
      <div className="flex items-center justify-between border-b border-border bg-card px-3 py-1.5">
        <div className="min-w-0">
          <p className="font-semibold text-foreground">Workspace terminal</p>
          <p className="truncate text-[10px] text-muted-foreground">
            Virtual shell · {workspaceName}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7 shrink-0"
          onClick={onClose}
          aria-label="Close terminal"
        >
          <X className="size-3.5" />
        </Button>
      </div>

      <div ref={terminalRef} className="min-h-0 flex-1 space-y-1 overflow-y-auto bg-background p-4">
        {commands.map((line, index) => (
          <div key={`${index}-${line}`} className="whitespace-pre-wrap break-all leading-relaxed">
            {line}
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="border-t border-border bg-card px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="font-bold text-primary" aria-hidden="true">$</span>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            className="flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground focus:ring-0"
            placeholder="Type a workspace command..."
            aria-label="Workspace terminal command"
          />
        </div>
      </form>
    </div>
  );
}
