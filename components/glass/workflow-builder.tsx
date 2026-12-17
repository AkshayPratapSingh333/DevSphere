"use client";

import React, { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { GenerationProgress } from "@/components/editor/generation-progress";
import { parseFilesFromResponse, mergeFiles } from "@/lib/file-parser";
import { getDefaultProjectFiles } from "@/lib/default-project";
import type { ProjectFile, Version } from "@/types/project";
import {
  Sparkles,
  Play,
  FileCode,
  CheckCircle,
  Eye,
  GitBranch,
  ArrowRight,
  Code2,
  RefreshCw,
  Layers,
  Terminal,
  ShieldAlert,
  SlidersHorizontal,
} from "lucide-react";

interface WorkflowStep {
  id: string;
  title: string;
  detail: string;
  status: "idle" | "running" | "completed";
}

export function WorkflowBuilder() {
  const [activeTab, setActiveTab] = useState<"workflow" | "code" | "preview">("workflow");
  const [selectedFile, setSelectedFile] = useState<string>("src/App.tsx");
  const [isSimulating, setIsSimulating] = useState(false);
  const [streamProgress, setStreamProgress] = useState(0);
  const [streamContent, setStreamContent] = useState("");
  const [currentVersion, setCurrentVersion] = useState<number>(0);
  
  // Starting files from v0
  const [projectFiles, setProjectFiles] = useState<ProjectFile[]>(() =>
    getDefaultProjectFiles("DevSphere Sample")
  );
  
  // Versions history
  const [versions, setVersions] = useState<Version[]>([
    {
      versionNumber: 0,
      prompt: "Initial project setup",
      model: "system",
      files: getDefaultProjectFiles("DevSphere Sample"),
      changedFiles: ["src/App.tsx", "src/index.tsx", "src/index.css", "package.json"],
      type: "manual",
      createdAt: new Date().toISOString(),
      fileCount: 4,
    },
  ]);

  // Steps in the AI Application Builder Workflow
  const [steps, setSteps] = useState<WorkflowStep[]>([
    { id: "prompt", title: "1. User Prompt", detail: "Natural language requirement received", status: "completed" },
    { id: "model", title: "2. AI Model Selection", detail: "Routing to provider model", status: "idle" },
    { id: "stream", title: "3. Streaming Generation", detail: "Generating <file path='...'> blocks", status: "idle" },
    { id: "parser", title: "4. Parser & Validation", detail: "Sanitizing paths, stripping fences", status: "idle" },
    { id: "merge", title: "5. Smart Merge", detail: "Patching updated files deterministically", status: "idle" },
    { id: "snapshot", title: "6. New Version Snapshot", detail: "Creating immutable checkpoint in R2", status: "idle" },
    { id: "preview", title: "7. Editor & Live Preview", detail: "Syncing code & rendering sandbox", status: "idle" },
  ]);

  const targetSimulatedOutput = [
    'I will build a responsive Task Management application with status badges, priority toggles, and live metrics.',
    '',
    '<file path="src/App.tsx">',
    'import React, { useState } from "react";',
    'import { CheckCircle2, Clock, AlertCircle, Plus, Sparkles } from "lucide-react";',
    '',
    'interface Task {',
    '  id: number;',
    '  title: string;',
    '  priority: "low" | "medium" | "high";',
    '  status: "pending" | "completed";',
    '}',
    '',
    'export default function App() {',
    '  const [tasks, setTasks] = useState<Task[]>([',
    '    { id: 1, title: "Implement AI Model Registry selector", priority: "high", status: "completed" },',
    '    { id: 2, title: "Configure Cloudflare KV and R2 persistence", priority: "high", status: "completed" },',
    '    { id: 3, title: "Design Liquid Glass frosted cards & tokens", priority: "medium", status: "pending" },',
    '    { id: 4, title: "Connect Clerk JWT webhook verification", priority: "low", status: "pending" }',
    '  ]);',
    '  const [filter, setFilter] = useState<"all" | "pending" | "completed">("all");',
    '',
    '  const toggleTask = (id: number) => {',
    '    setTasks(tasks.map(t => t.id === id ? { ...t, status: t.status === "completed" ? "pending" : "completed" } : t));',
    '  };',
    '',
    '  const filteredTasks = tasks.filter(t => filter === "all" ? true : t.status === filter);',
    '',
    '  return (',
    '    <div className="min-h-screen bg-[#171c22] text-[#e1e5e9] p-6 font-sans">',
    '      <div className="max-w-2xl mx-auto space-y-6">',
    '        <header className="flex items-center justify-between border-b border-white/10 pb-4">',
    '          <div>',
    '            <h1 className="text-xl font-bold tracking-tight text-[#e1e5e9] flex items-center gap-2">',
    '              <Sparkles className="size-5 text-[#d8b66a]" />',
    '              DevSphere Task Workspace',
    '            </h1>',
    '            <p className="text-xs text-zinc-400 mt-0.5">Iterative AI generation v1</p>',
    '          </div>',
    '          <div className="text-xs font-mono bg-white/5 border border-white/10 px-2.5 py-1 rounded-md text-[#d8b66a]">',
    '            {tasks.filter(t => t.status === "completed").length}/{tasks.length} Done',
    '          </div>',
    '        </header>',
    '',
    '        <div className="flex gap-2">',
    '          {(["all", "pending", "completed"] as const).map(f => (',
    '            <button',
    '              key={f}',
    '              onClick={() => setFilter(f)}',
    '              className={`px-3 py-1 rounded-lg text-xs capitalize transition-colors ${',
    '                filter === f ? "bg-[#d8b66a] text-[#171c22] font-semibold" : "bg-white/5 text-[#b9c0c7] hover:text-[#e1e5e9]"',
    '              }`}',
    '            >',
    '              {f}',
    '            </button>',
    '          ))}',
    '        </div>',
    '',
    '        <div className="space-y-2">',
    '          {filteredTasks.map(task => (',
    '            <div',
    '              key={task.id}',
    '              onClick={() => toggleTask(task.id)}',
    '              className="group flex items-center justify-between p-3.5 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.06] cursor-pointer transition-all"',
    '            >',
    '              <div className="flex items-center gap-3">',
    '                <div className={`size-4 rounded-full border flex items-center justify-center ${',
    '                  task.status === "completed" ? "bg-[#d8b66a]/20 border-[#d8b66a] text-[#d8b66a]" : "border-[#7d8791]"',
    '                }`}>',
    '                  {task.status === "completed" && <CheckCircle2 className="size-3" />}',
    '                </div>',
    '                <span className={`text-sm ${task.status === "completed" ? "line-through text-zinc-500" : "text-zinc-200"}`}>',
    '                  {task.title}',
    '                </span>',
    '              </div>',
    '              <span className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded border ${',
    '                task.priority === "high" ? "bg-[#d8b66a]/10 text-[#d8b66a] border-[#d8b66a]/30" : ',
    '                task.priority === "medium" ? "bg-[#b9c0c7]/10 text-[#b9c0c7] border-[#b9c0c7]/30" : ',
    '                "bg-[#29313a] text-[#b9c0c7] border-[#7d8791]"',
    '              }`}>',
    '                {task.priority}',
    '              </span>',
    '            </div>',
    '          ))}',
    '        </div>',
    '      </div>',
    '    </div>',
    '  );',
    '}',
    '</file>',
    '',
    '<file path="src/types.ts">',
    'export interface Task {',
    '  id: number;',
    '  title: string;',
    '  priority: "low" | "medium" | "high";',
    '  status: "pending" | "completed";',
    '}',
    '</file>',
  ].join("\n");

  const runWorkflowSimulation = () => {
    if (isSimulating) return;
    setIsSimulating(true);
    setStreamContent("");
    setStreamProgress(0);

    // Step 1: Prompt
    setSteps(s => s.map((step, i) => i === 0 ? { ...step, status: "completed" } : { ...step, status: "idle" }));

    // Step 2: AI model
    setTimeout(() => {
      setSteps(s => s.map((step, i) => i <= 1 ? { ...step, status: "completed" } : i === 2 ? { ...step, status: "running" } : step));
    }, 600);

    // Step 3: Stream content
    let charIndex = 0;
    const interval = setInterval(() => {
      charIndex += 45;
      if (charIndex < targetSimulatedOutput.length) {
        setStreamContent(targetSimulatedOutput.slice(0, charIndex));
        setStreamProgress(Math.floor((charIndex / targetSimulatedOutput.length) * 100));
      } else {
        clearInterval(interval);
        setStreamContent(targetSimulatedOutput);
        setStreamProgress(100);

        // Step 4: Parser & Validation
        setSteps(s => s.map((step, i) => i <= 2 ? { ...step, status: "completed" } : i === 3 ? { ...step, status: "running" } : step));

        setTimeout(() => {
          // Parse the files from the response using the exact worker parser
          const extracted = parseFilesFromResponse(targetSimulatedOutput);

          // Step 5: Smart Merge
          setSteps(s => s.map((step, i) => i <= 3 ? { ...step, status: "completed" } : i === 4 ? { ...step, status: "running" } : step));

          setTimeout(() => {
            const merged = mergeFiles(projectFiles, extracted);
            setProjectFiles(merged);

            // Step 6: Version Snapshot
            setSteps(s => s.map((step, i) => i <= 4 ? { ...step, status: "completed" } : i === 5 ? { ...step, status: "running" } : step));

            const newVerNumber = currentVersion + 1;
            setCurrentVersion(newVerNumber);
            const newVersion: Version = {
              versionNumber: newVerNumber,
              prompt: "Build task manager with priority toggles and filter",
              model: "claude-sonnet-4-5",
              files: merged,
              changedFiles: extracted.map(f => f.path),
              type: "ai",
              createdAt: new Date().toISOString(),
              fileCount: merged.length,
            };
            setVersions(v => [newVersion, ...v]);

            // Step 7: Preview ready
            setTimeout(() => {
              setSteps(s => s.map(step => ({ ...step, status: "completed" })));
              setIsSimulating(false);
              setActiveTab("preview");
            }, 600);
          }, 600);
        }, 500);
      }
    }, 40);
  };

  const selectedFileContent =
    projectFiles.find((f) => f.path === selectedFile)?.content || "";

  return (
    <div className="w-full max-w-5xl mx-auto my-12 space-y-4">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="outline">Live Engine Architecture</Badge>
            <span className="text-xs text-muted-foreground font-mono">
              worker/src/ai/system-prompt.ts & file-parser.ts
            </span>
          </div>
          <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1.5">
            AI Application Builder Workflow
          </h3>
          <p className="text-xs text-muted-foreground">
            Prompt → Structured <code className="text-foreground">&lt;file path=&quot;...&quot;&gt;</code> tags → Parser & Validation → Deterministic Merge → Immutable R2 Version → Preview
          </p>
        </div>

        {/* Trigger Simulation Button */}
        <Button
          onClick={runWorkflowSimulation}
          disabled={isSimulating}
          className="border-0 bg-primary font-semibold text-primary-foreground shadow-lg hover:bg-primary/90"
        >
          <Play className={cn("size-3.5 fill-current", isSimulating && "animate-spin")} />
          <span>{isSimulating ? "Running Pipeline..." : "Run Builder Flow (v" + (currentVersion + 1) + ")"}</span>
        </Button>
      </div>

      {/* Main Glass Workspace Container */}
      <Card variant="glass" className="overflow-hidden border border-white/12">
        <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as "workflow" | "code" | "preview")}>
          {/* Workspace Top Toolbar */}
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/8 bg-white/[0.02]">
            <div className="flex items-center gap-1.5">
              <div className="size-2 rounded-full bg-muted-foreground/30" />
              <div className="size-2 rounded-full bg-primary/60" />
              <div className="size-2 rounded-full bg-muted-foreground/50" />
              <span className="ml-2 text-xs font-mono text-muted-foreground">
                devsphere-engine / v{currentVersion} snapshot
              </span>
            </div>

            {/* shadcn TabsList */}
            <TabsList variant="glass">
              <TabsTrigger value="workflow">Workflow Pipeline</TabsTrigger>
              <TabsTrigger value="code">Code Files ({projectFiles.length})</TabsTrigger>
              <TabsTrigger value="preview">Live App Preview</TabsTrigger>
            </TabsList>
          </div>

          {/* Tab 1: Workflow Pipeline View */}
          <TabsContent value="workflow" className="m-0">
            <div className="p-6 space-y-6">
              {/* Pipeline Step Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {steps.slice(0, 4).map((step) => (
                  <div
                    key={step.id}
                    className={cn(
                      "p-3 rounded-xl border text-left transition-all",
                      step.status === "completed"
                        ? "bg-primary/10 border-primary/30 text-foreground"
                        : step.status === "running"
                        ? "bg-primary/15 border-primary/40 text-foreground shadow-[0_0_15px_rgba(196,160,90,0.12)]"
                        : "bg-secondary/30 border-border text-muted-foreground"
                    )}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold">{step.title}</span>
                      {step.status === "completed" && (
                        <CheckCircle className="size-3.5 text-primary" />
                      )}
                      {step.status === "running" && (
                        <RefreshCw className="size-3.5 text-primary animate-spin" />
                      )}
                    </div>
                    <p className="text-[11px] opacity-80 leading-relaxed">{step.detail}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {steps.slice(4).map((step) => (
                  <div
                    key={step.id}
                    className={cn(
                      "p-3 rounded-xl border text-left transition-all",
                      step.status === "completed"
                        ? "bg-primary/10 border-primary/30 text-foreground"
                        : step.status === "running"
                        ? "bg-primary/15 border-primary/40 text-foreground shadow-[0_0_15px_rgba(196,160,90,0.12)]"
                        : "bg-secondary/30 border-border text-muted-foreground"
                    )}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold">{step.title}</span>
                      {step.status === "completed" && (
                        <CheckCircle className="size-3.5 text-primary" />
                      )}
                      {step.status === "running" && (
                        <RefreshCw className="size-3.5 text-primary animate-spin" />
                      )}
                    </div>
                    <p className="text-[11px] opacity-80 leading-relaxed">{step.detail}</p>
                  </div>
                ))}
              </div>

              {/* Streaming Visualizer component */}
              <div className="mt-4">
                <span className="text-xs font-medium text-muted-foreground block mb-2">
                  Real-Time Streaming Generation UX & File Tag Parser
                </span>
                <GenerationProgress
                  content={streamContent || (currentVersion > 0 ? targetSimulatedOutput : "")}
                  isStreaming={isSimulating}
                  changedFiles={
                    currentVersion > 0
                      ? ["src/App.tsx", "src/types.ts"]
                      : ["src/App.tsx", "src/index.tsx", "src/index.css", "package.json"]
                  }
                />
              </div>
            </div>
          </TabsContent>

          {/* Tab 2: Code Files & Parser Output */}
          <TabsContent value="code" className="m-0">
            <div className="flex h-96">
              {/* File Explorer Tree */}
              <div className="w-56 border-r border-white/8 p-3 space-y-1 bg-white/[0.01]">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block px-2 mb-2">
                  Project Files
                </span>
                {projectFiles.map((file) => (
                  <button
                    key={file.path}
                    onClick={() => setSelectedFile(file.path)}
                    className={cn(
                      "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-mono transition-colors text-left",
                      selectedFile === file.path
                        ? "bg-white/12 text-foreground font-medium"
                        : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                    )}
                  >
                    <FileCode className="size-3.5 text-primary shrink-0" />
                    <span className="truncate">{file.path}</span>
                  </button>
                ))}
              </div>

              {/* File Content Preview */}
              <div className="flex-1 p-4 bg-[#171c22] font-mono text-xs overflow-auto">
                <div className="flex items-center justify-between pb-2 mb-3 border-b border-white/8 text-muted-foreground text-[11px]">
                  <span>{selectedFile}</span>
                  <span>UTF-8 · TypeScript</span>
                </div>
                <pre className="text-zinc-300 leading-relaxed whitespace-pre-wrap">
                  {selectedFileContent}
                </pre>
              </div>
            </div>
          </TabsContent>

          {/* Tab 3: Live Application Preview */}
          <TabsContent value="preview" className="m-0">
            <div className="p-4 bg-background">
              <div className="rounded-xl border border-border overflow-hidden shadow-2xl bg-card">
                {/* Fake Browser Chrome */}
                <div className="flex items-center justify-between px-4 py-2 border-b border-white/8 bg-zinc-900/60">
                  <div className="flex items-center gap-2">
                    <div className="size-2.5 rounded-full bg-zinc-700" />
                    <div className="size-2.5 rounded-full bg-zinc-700" />
                    <div className="size-2.5 rounded-full bg-zinc-700" />
                    <div className="ml-2 px-3 py-0.5 rounded-md text-[11px] font-mono bg-black/40 text-muted-foreground border border-white/6">
                      http://localhost:3000
                    </div>
                  </div>
                  <Badge variant="emerald" className="gap-1 text-[10px]">
                    <span className="size-1.5 rounded-full bg-primary animate-pulse" />
                    Sandpack Ready
                  </Badge>
                </div>

                {/* Rendered Live Preview App */}
                <div className="p-6">
                  {currentVersion === 0 ? (
                    <div className="text-center py-12 space-y-3">
                      <h2 className="text-2xl font-bold text-foreground">
                        DevSphere Starter Template (v0)
                      </h2>
                      <p className="text-sm text-muted-foreground max-w-md mx-auto">
                        Initial template before generation. Click &quot;Run Builder Flow&quot; to execute the multi-step AI orchestration and generate the Task Workspace.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4 max-w-lg mx-auto">
                      <div className="flex items-center justify-between pb-3 border-b border-white/10">
                        <div>
                          <h4 className="text-base font-bold text-foreground flex items-center gap-1.5">
                            <Sparkles className="size-4 text-primary" />
                            Generated Application Preview
                          </h4>
                          <p className="text-xs text-muted-foreground">
                            v{currentVersion} snapshot compiled from generated files
                          </p>
                        </div>
                        <Badge variant="emerald" className="font-mono text-[10px]">
                          Live Active
                        </Badge>
                      </div>

                      <div className="space-y-2">
                        {[
                          { title: "Implement AI Model Registry selector", prio: "HIGH", done: true },
                          { title: "Configure Cloudflare KV and R2 persistence", prio: "HIGH", done: true },
                          { title: "Design Liquid Glass frosted cards & tokens", prio: "MEDIUM", done: false },
                          { title: "Connect Clerk JWT webhook verification", prio: "LOW", done: false },
                        ].map((item, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between p-3 rounded-lg border border-white/8 bg-white/[0.02]"
                          >
                            <div className="flex items-center gap-2.5">
                              <div
                                className={cn(
                                  "size-4 rounded-full border flex items-center justify-center text-[10px]",
                                  item.done
                                    ? "bg-primary/20 border-primary text-primary"
                                    : "border-border"
                                )}
                              >
                                {item.done && "✓"}
                              </div>
                              <span
                                className={cn(
                                  "text-xs",
                                  item.done ? "line-through text-muted-foreground" : "text-foreground"
                                )}
                              >
                                item.title
                              </span>
                            </div>
                            <Badge
                              variant={
                                item.prio === "HIGH"
                                  ? "destructive"
                                  : item.prio === "MEDIUM"
                                  ? "amber"
                                  : "secondary"
                              }
                              className="text-[9px] px-1.5 py-0 font-mono"
                            >
                              {item.prio}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  );
}
