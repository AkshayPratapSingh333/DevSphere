"use client";

import { useState } from "react";
import {
  Play,
  ShieldAlert,
  GitBranch,
  Rocket,
  Activity,
  RotateCcw,
  Terminal as TerminalIcon,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { executionApi, gitApi, securityApi, testingApi } from "@/app/lib/api";

interface OpsPanelProps {
  projectId: string;
}

export function OpsPanel({ projectId }: OpsPanelProps) {
  const [command, setCommand] = useState("pytest");
  const [execOutput, setExecOutput] = useState<string>("");
  const [execLoading, setExecLoading] = useState(false);

  const [securityIssues, setSecurityIssues] = useState<
    Array<{ severity: string; title: string; file?: string; line?: number; description: string }>
  >([]);
  const [securityLoading, setSecurityLoading] = useState(false);

  const [commits, setCommits] = useState<
    Array<{ hash: string; message: string; author: string; date: string }>
  >([]);
  const [commitMessage, setCommitMessage] = useState("chore: snapshot");
  const [gitLoading, setGitLoading] = useState(false);

  const [deployTarget, setDeployTarget] = useState("vercel");
  const [deployStatus, setDeployStatus] = useState<string>("Ready to deploy");

  async function handleRunCommand() {
    setExecLoading(true);
    try {
      const res = await executionApi.run({ projectId, command });
      setExecOutput(
        `[exit ${res.exitCode}]\n${res.stdout}${res.stderr ? `\nSTDERR:\n${res.stderr}` : ""}`
      );
    } catch (err) {
      setExecOutput(`Error: ${err instanceof Error ? err.message : "Execution failed"}`);
    } finally {
      setExecLoading(false);
    }
  }

  async function handleRunTests() {
    setExecLoading(true);
    try {
      const res = await testingApi.run(projectId);
      setExecOutput(
        `Tests: ${res.passed} passed, ${res.failed} failed\n\n${res.output}`
      );
    } catch (err) {
      setExecOutput(`Error: ${err instanceof Error ? err.message : "Test run failed"}`);
    } finally {
      setExecLoading(false);
    }
  }

  async function handleSecurityScan() {
    setSecurityLoading(true);
    try {
      const res = await securityApi.scan(projectId);
      setSecurityIssues(res.issues || []);
    } catch (err) {
      setSecurityIssues([
        {
          severity: "HIGH",
          title: "Scan failed",
          description: err instanceof Error ? err.message : "Unable to reach security scanner",
        },
      ]);
    } finally {
      setSecurityLoading(false);
    }
  }

  async function handleLoadHistory() {
    setGitLoading(true);
    try {
      const res = await gitApi.history(projectId);
      setCommits(res.commits || []);
    } catch {
      setCommits([]);
    } finally {
      setGitLoading(false);
    }
  }

  async function handleCommit() {
    setGitLoading(true);
    try {
      await gitApi.commit(projectId, commitMessage);
      await handleLoadHistory();
    } finally {
      setGitLoading(false);
    }
  }

  async function handleRollback(hash: string) {
    setGitLoading(true);
    try {
      await gitApi.rollback(projectId, hash);
      await handleLoadHistory();
    } finally {
      setGitLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card/80 p-4 backdrop-blur-md">
      <Tabs defaultValue="execution" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="execution" className="gap-1.5 text-xs">
            <TerminalIcon className="h-3.5 w-3.5" />
            Sandbox & Tests
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-1.5 text-xs">
            <ShieldAlert className="h-3.5 w-3.5" />
            Security
          </TabsTrigger>
          <TabsTrigger value="git" className="gap-1.5 text-xs" onClick={handleLoadHistory}>
            <GitBranch className="h-3.5 w-3.5" />
            Git & Rollback
          </TabsTrigger>
          <TabsTrigger value="deploy" className="gap-1.5 text-xs">
            <Rocket className="h-3.5 w-3.5" />
            Deploy & Monitor
          </TabsTrigger>
        </TabsList>

        <TabsContent value="execution" className="mt-3 space-y-3">
          <div className="flex gap-2">
            <Input
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder="Command to run in Docker sandbox..."
              className="font-mono text-xs"
            />
            <Button size="sm" onClick={handleRunCommand} disabled={execLoading}>
              <Play className="mr-1 h-3.5 w-3.5" />
              Run
            </Button>
            <Button size="sm" variant="secondary" onClick={handleRunTests} disabled={execLoading}>
              Run Tests
            </Button>
          </div>
          <pre className="max-h-48 overflow-auto rounded-lg bg-background/80 p-3 font-mono text-xs text-foreground border border-border">
            {execOutput || "Run a command or test suite in the isolated Docker sandbox."}
          </pre>
        </TabsContent>

        <TabsContent value="security" className="mt-3 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              Static analysis (Bandit) & dependency audit (pip-audit).
            </p>
            <Button size="sm" onClick={handleSecurityScan} disabled={securityLoading}>
              <ShieldAlert className="mr-1 h-3.5 w-3.5" />
              {securityLoading ? "Scanning..." : "Run Security Scan"}
            </Button>
          </div>
          <div className="max-h-48 space-y-2 overflow-auto">
            {securityIssues.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-background/60 p-3 text-xs text-muted-foreground">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                No security issues reported yet.
              </div>
            ) : (
              securityIssues.map((issue, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-border bg-background/60 p-2.5 text-xs"
                >
                  <div className="flex items-center gap-2 font-medium">
                    <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
                    <span>[{issue.severity}]</span>
                    <span>{issue.title}</span>
                  </div>
                  <p className="mt-1 text-muted-foreground">{issue.description}</p>
                </div>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="git" className="mt-3 space-y-3">
          <div className="flex gap-2">
            <Input
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              placeholder="Commit message..."
              className="text-xs"
            />
            <Button size="sm" onClick={handleCommit} disabled={gitLoading}>
              Commit Snapshot
            </Button>
          </div>
          <div className="max-h-48 space-y-2 overflow-auto">
            {commits.length === 0 ? (
              <p className="text-xs text-muted-foreground">No Git commits loaded yet.</p>
            ) : (
              commits.map((c) => (
                <div
                  key={c.hash}
                  className="flex items-center justify-between rounded-lg border border-border bg-background/60 p-2 text-xs"
                >
                  <div>
                    <span className="font-mono text-primary">{c.hash.slice(0, 7)}</span>{" "}
                    <span>{c.message}</span>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleRollback(c.hash)}
                    disabled={gitLoading}
                  >
                    <RotateCcw className="mr-1 h-3 w-3" />
                    Rollback
                  </Button>
                </div>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="deploy" className="mt-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              <span className="text-xs font-medium">Target:</span>
              <select
                value={deployTarget}
                onChange={(e) => setDeployTarget(e.target.value)}
                className="rounded-md border border-border bg-background px-2 py-1 text-xs"
              >
                <option value="vercel">Vercel</option>
                <option value="cloudflare">Cloudflare</option>
                <option value="docker">Docker Compose</option>
              </select>
            </div>
            <Button
              size="sm"
              onClick={() => setDeployStatus(`Queued deployment to ${deployTarget}`)}
            >
              <Rocket className="mr-1 h-3.5 w-3.5" />
              Deploy
            </Button>
          </div>
          <div className="rounded-lg border border-border bg-background/60 p-3 text-xs text-muted-foreground">
            Status: <span className="font-medium text-foreground">{deployStatus}</span>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
