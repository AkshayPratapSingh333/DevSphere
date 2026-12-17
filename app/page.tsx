"use client";

import React, { useState } from "react";
import {
  Brain,
  Code2,
  GitBranch,
  Layers,
  Terminal,
  Eye,
  Shield,
  TestTube,
  Rocket,
  Search,
  Package,
  Settings,
  Zap,
  MessageSquare,
  CheckCircle,
  ArrowRight,
  Star,
  FileCode,
  Database,
  Server,
  Cpu,
  BarChart3,
  BookOpen,
  Bug,
  GitMerge,
  Monitor,
  Play,
  Sparkles,
  Lock,
  Globe,
  ChevronRight,
  Sliders,
  Moon,
  Sun,
} from "lucide-react";
import { MODELS } from "@/lib/models";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/theme-provider";
import { FloatingCommandBar } from "@/components/glass/floating-command-bar";
import { MetricsRow } from "@/components/glass/metrics-row";
import { WorkflowBuilder } from "@/components/glass/workflow-builder";
import { SettingsModal } from "@/components/glass/settings-modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Glass, GlassButton } from "@/components/ui/glass";
import { Show, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import Image from "next/image";

// ─────────────────────────────────────────────
// Data Collections
// ─────────────────────────────────────────────

const AGENTS = [
  { icon: Brain, name: "Planner Agent", desc: "Converts ideas into structured requirements and execution tasks" },
  { icon: Layers, name: "Architect Agent", desc: "Designs scalable system architecture and technology stack" },
  { icon: Sparkles, name: "UI/UX Agent", desc: "Creates layouts, components, design tokens, and fluid ergonomics" },
  { icon: Code2, name: "Frontend Agent", desc: "Develops React, Next.js, TypeScript and Tailwind component code" },
  { icon: Server, name: "Backend Agent", desc: "Creates Hono endpoints, business logic and Cloudflare services" },
  { icon: Database, name: "Database Agent", desc: "Designs KV metadata, R2 snapshot schemas, and queries" },
  { icon: TestTube, name: "Testing Agent", desc: "Writes and executes automated unit, component and integration tests" },
  { icon: Bug, name: "Debugging Agent", desc: "Analyzes stack traces, finds root causes and applies fixes" },
  { icon: Shield, name: "Security Agent", desc: "Audits dependency security, path traversal and Clerk auth claims" },
  { icon: GitBranch, name: "Code Review Agent", desc: "Reviews code maintainability, clean composition and conventions" },
  { icon: Rocket, name: "DevOps Agent", desc: "Configures CI/CD pipelines, Wrangler settings and edge deployments" },
  { icon: BookOpen, name: "Documentation Agent", desc: "Generates clear READMEs, domain specs, and typed API guides" },
  { icon: BarChart3, name: "Performance Agent", desc: "Profiles bundle footprints, lazy resets and edge latencies" },
  { icon: Globe, name: "Deployment Agent", desc: "Automates Cloudflare Workers deploy and monitors live endpoints" },
];

const IDE_FEATURES = [
  { icon: Code2, label: "Monaco Editor", desc: "VS Code-grade code editing with syntax highlight and IntelliSense" },
  { icon: FileCode, label: "File Explorer", desc: "Create, rename, delete and organize project directories" },
  { icon: Terminal, label: "Integrated Terminal", desc: "Run npm, pnpm, Python, Wrangler and Git commands" },
  { icon: Layers, label: "Multi-Process Terminals", desc: "Run frontend preview, worker API, and tests concurrently" },
  { icon: Eye, label: "Live Sandpack Preview", desc: "Real-time sandbox compilation without manual reloads" },
  { icon: GitBranch, label: "Git & Diff Viewer", desc: "Monaco side-by-side diff comparisons of additions and removals" },
  { icon: Search, label: "Global Project Search", desc: "Instant text and symbol search across all workspace files" },
  { icon: Package, label: "Package Manager", desc: "Safe dependency resolution with lockfile verification" },
  { icon: Lock, label: "Environment Secrets", desc: "Secure Cloudflare secrets and .dev.vars encryption" },
  { icon: Settings, label: "Command Palette", desc: "Keyboard-first workflow triggered via Cmd+K shortcuts" },
  { icon: Bug, label: "Error Diagnostics Panel", desc: "Parse runtime exceptions and AI auto-repair suggestions" },
  { icon: Monitor, label: "Port & Network Manager", desc: "Inspect development server port bindings and endpoints" },
];

const LIFECYCLE_STEPS = [
  "Idea", "Planning", "Architecture", "UI/UX", "Coding",
  "Testing", "Debugging", "Security", "Deployment", "Monitoring",
];

const PROVIDER_SECTION_STYLES: Record<string, { badge: string; rim: string }> = {
  anthropic: { badge: "bg-secondary text-secondary-foreground border-border", rim: "hover:border-primary/40" },
  openai: { badge: "bg-secondary text-secondary-foreground border-border", rim: "hover:border-primary/40" },
  google: { badge: "bg-secondary text-secondary-foreground border-border", rim: "hover:border-primary/40" },
  deepseek: { badge: "bg-secondary text-secondary-foreground border-border", rim: "hover:border-primary/40" },
};

// ─────────────────────────────────────────────
// Home Page Component
// ─────────────────────────────────────────────

export default function HomePage() {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/25 selection:text-foreground">
      {/* ──────────────── Navbar ──────────────── */}
      <header className="fixed top-0 inset-x-0 z-50 border-b border-border bg-background/85 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Link href="/" aria-label="DevSphere home" className="size-8 rounded-xl overflow-hidden glass-prominent flex items-center justify-center p-1 border border-border shadow-sm">
              <Image
                src="/icon.png"
                alt="DevSphere Logo"
                width={28}
                height={28}
                className="size-full object-contain rounded-lg"
                priority
              />
            </Link>
            <div className="flex flex-col">
              <span className="text-sm font-bold tracking-tight text-foreground flex items-center gap-1.5">
                DevSphere
                <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-medium bg-secondary text-secondary-foreground">
                  v1.0
                </span>
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-muted-foreground">
            <a href="#workflow" className="hover:text-foreground transition-colors">
              Workflow Engine
            </a>
            <a href="#agents" className="hover:text-foreground transition-colors">
              14 Agents
            </a>
            <a href="#models" className="hover:text-foreground transition-colors">
              Model Registry
            </a>
            <a href="#ide" className="hover:text-foreground transition-colors">
              IDE & Sandpack
            </a>
            <a href="#pricing" className="hover:text-foreground transition-colors">
              Credits & Plans
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Button
              variant="glassControl"
              size="sm"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
              aria-pressed={!isDark}
            >
              {isDark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
              <span className="hidden sm:inline">{isDark ? "Light" : "Dark"}</span>
            </Button>
            <Button
              variant="glassControl"
              size="sm"
              onClick={() => setIsSettingsOpen(true)}
              aria-label="Open Workspace Settings"
            >
              <Sliders className="size-3.5" />
              <span className="hidden sm:inline">Settings</span>
            </Button>

            {/* Clerk Authentication States */}
            <Show when="signed-out">
              <Button asChild variant="ghost" size="sm">
                <Link href="/sign-in">Sign In</Link>
              </Button>
              <Button
                asChild
                size="sm"
                className="font-semibold shadow-[inset_0_1px_0_0_rgba(255,255,255,0.8),0_2px_8px_rgba(0,0,0,0.3)]"
              >
                <Link href="/sign-up">Get Started</Link>
              </Button>
            </Show>

            <Show when="signed-in">
              <Button
                asChild
                size="sm"
                className="font-semibold shadow-[inset_0_1px_0_0_rgba(255,255,255,0.8),0_2px_8px_rgba(0,0,0,0.3)]"
              >
                <Link href="/dashboard">Workspace</Link>
              </Button>
              <div className="flex items-center pl-1">
                <UserButton
                  appearance={{
                    elements: {
                      userButtonAvatarBox: "size-8 rounded-lg ring-1 ring-white/20",
                    },
                  }}
                />
              </div>
            </Show>
          </div>
        </div>
      </header>

      {/* ──────────────── Hero Section ──────────────── */}
      <section className="relative pt-32 pb-16 px-4 overflow-hidden">
        {/* Subtle Ambient Glow */}
        <div
          aria-hidden
          className="pointer-events-none absolute top-12 left-1/2 -translate-x-1/2 w-[800px] h-[400px] rounded-full opacity-40 blur-3xl"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(38, 38, 45, 0.9) 0%, transparent 70%)",
          }}
        />

        <div className="relative max-w-4xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full glass-pill text-xs font-medium text-muted-foreground">
            <Image
              src="/icon.png"
              alt="Icon"
              width={18}
              height={18}
              className="size-4.5 rounded-full object-contain"
              priority
            />
            <span>AI-Powered Autonomous Software Development Platform</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-[-0.03em] text-foreground leading-[1.08]">
            An AI Software Engineering Workspace.
            <br />
            <span className="text-muted-foreground font-normal">
              Not just an AI website builder.
            </span>
          </h1>

          <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Take any project through its entire software development lifecycle: idea, planning, architecture, code generation, validation, testing, and edge deployment.
          </p>

          <div className="flex items-center justify-center gap-3 pt-1">
            <Show when="signed-out">
              <Button asChild size="lg" className="font-semibold">
                <Link href="/sign-up">
                  Get started
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild variant="ghost" size="lg">
                <Link href="/sign-in">Sign in</Link>
              </Button>
            </Show>
            <Show when="signed-in">
              <Button asChild size="lg" className="font-semibold">
                <Link href="/dashboard">
                  Open workspace
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </Show>
          </div>

          {/* Floating Command Bar Prompt Input */}
          <div className="pt-2">
            <FloatingCommandBar />
          </div>

          {/* 3-Card Metrics Row with Optical Glass */}
          <MetricsRow />
        </div>
      </section>

      {/* ──────────────── Interactive Workflow Section ──────────────── */}
      <section id="workflow" className="px-4 py-8">
        <WorkflowBuilder />
      </section>

      {/* ──────────────── Multi-Agent Fleet Section ──────────────── */}
      <section id="agents" className="py-20 px-4 border-t border-border">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-control text-xs font-medium text-primary">
              <Cpu className="size-3.5" />
              <span>Multi-Agent Architecture</span>
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-foreground">
              14 Specialized AI Agents Orchestrated
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-xl mx-auto">
              DevSphere does not rely on a single monolithic prompt. An orchestrator coordinates 14 purpose-built agents with explicit inputs, outputs, and validation barriers.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {AGENTS.map((agent) => {
              const Icon = agent.icon;
              return (
                <div
                  key={agent.name}
                  className="p-4 rounded-xl glass-frosted border border-border hover:border-primary/40 transition-all space-y-2 group"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="size-7 rounded-lg glass-control flex items-center justify-center text-muted-foreground group-hover:text-primary transition-colors">
                      <Icon className="size-4" />
                    </div>
                    <span className="text-xs font-semibold text-foreground">
                      {agent.name}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {agent.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ──────────────── 8 Models Registry Section ──────────────── */}
      <section id="models" className="py-20 px-4 border-t border-border">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-control text-xs font-medium text-primary">
              <Zap className="size-3.5" />
              <span>Multi-Provider Model Selection</span>
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-foreground">
              Frontier Model Registry
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-xl mx-auto">
              Switch seamlessly across Anthropic, OpenAI, Google, and DeepSeek. Credit costs are deducted transparently post-generation.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {MODELS.map((model) => {
              const style = PROVIDER_SECTION_STYLES[model.provider] || {
                badge: "bg-secondary text-secondary-foreground border-border",
                rim: "hover:border-primary/40",
              };
              return (
                <div
                  key={model.id}
                  className={cn(
                    "p-4 rounded-xl glass-prominent flex flex-col justify-between border border-border transition-all",
                    style.rim
                  )}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className={cn("px-2 py-0.5 rounded text-[10px] font-semibold border", style.badge)}>
                        {model.provider.toUpperCase()}
                      </span>
                      <span
                        className={cn(
                          "px-1.5 py-0.2 rounded text-[9px] font-bold",
                          model.tier === "premium"
                            ? "bg-primary/20 text-primary border border-primary/30"
                            : "bg-secondary text-muted-foreground"
                        )}
                      >
                        {model.tier === "premium" ? "PRO" : "FREE"}
                      </span>
                    </div>

                    <div>
                      <h4 className="text-sm font-semibold text-foreground">
                        {model.name}
                      </h4>
                      <p className="text-[11px] text-muted-foreground line-clamp-2 mt-1 leading-relaxed">
                        {model.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>
                      Speed: <strong className="text-foreground font-medium capitalize">{model.speed}</strong>
                    </span>
                    <span className="font-mono text-foreground">
                      {model.creditCost} {model.creditCost === 1 ? "credit" : "credits"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ──────────────── VS Code-Like IDE Section ──────────────── */}
      <section id="ide" className="py-20 px-4 border-t border-border">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-control text-xs font-medium text-primary">
              <Monitor className="size-3.5" />
              <span>VS Code-Grade Environment</span>
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-foreground">
              Beyond a Code Generator — A Complete Workspace
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-xl mx-auto">
              Monaco editor, multi-process terminals, live Sandpack compilation, and git history let you code directly or collaborate with agents.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {IDE_FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="p-3.5 rounded-xl glass-subtle border border-border space-y-1.5"
                >
                  <div className="flex items-center gap-2">
                    <Icon className="size-4 text-muted-foreground" />
                    <span className="text-xs font-semibold text-foreground">
                      {item.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ──────────────── Full Dev Lifecycle ──────────────── */}
      <section className="py-20 px-4 border-t border-border">
        <div className="max-w-4xl mx-auto text-center space-y-8">
          <div className="space-y-2">
            <h3 className="text-2xl font-bold tracking-tight text-foreground">
              End-to-End Software Lifecycle
            </h3>
            <p className="text-xs text-muted-foreground">
              Every stage has an active agent and allows human intervention before committing changes.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {LIFECYCLE_STEPS.map((step, idx) => (
              <React.Fragment key={step}>
                <div className="px-3 py-1.5 rounded-lg glass-prominent text-xs font-medium text-foreground border border-border">
                  <span className="text-muted-foreground mr-1.5 font-mono">{idx + 1}.</span>
                  {step}
                </div>
                {idx < LIFECYCLE_STEPS.length - 1 && (
                  <ArrowRight className="size-3 text-muted-foreground hidden sm:inline" />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </section>

      {/* ──────────────── Pricing & Credits ──────────────── */}
      <section id="pricing" className="py-20 px-4 border-t border-border">
        <div className="max-w-4xl mx-auto space-y-10">
          <div className="text-center space-y-2">
            <h3 className="text-3xl font-bold tracking-tight text-foreground">
              Credits & Plans
            </h3>
            <p className="text-xs text-muted-foreground">
              Free users start with 50 credits per billing period. Pro users enjoy unlimited generations.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {/* Free Tier Card */}
            <Card variant="glass" className="p-6 border-border space-y-6 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Free Tier
                  </span>
                  <Badge variant="outline" className="text-[10px] font-mono">
                    Lazy reset
                  </Badge>
                </div>
                <div>
                  <span className="text-3xl font-extrabold text-foreground">50</span>
                  <span className="text-sm text-muted-foreground ml-1.5">credits/mo</span>
                </div>
                <ul className="space-y-2 text-xs text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-3.5 text-primary" />
                    <span>Up to 3 concurrent projects</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-3.5 text-primary" />
                    <span>Access to GPT-4o Mini, Haiku, Gemini Flash, DeepSeek</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-3.5 text-primary" />
                    <span>Monaco editor & Sandpack preview</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-3.5 text-primary" />
                    <span>Post-success quota deduction guarantee</span>
                  </li>
                </ul>
              </div>

              <Button variant="outline" className="w-full">
                Current Plan
              </Button>
            </Card>

            {/* Pro Tier Card */}
            <Card variant="glass" className="p-6 border-primary/40 space-y-6 flex flex-col justify-between shadow-[0_0_30px_rgba(173,138,69,0.1)]">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-primary uppercase tracking-wider">
                    Pro Workspace
                  </span>
                  <Badge variant="cyan" className="font-bold text-[9px]">
                    UNLIMITED SENTINEL
                  </Badge>
                </div>
                <div>
                  <span className="text-3xl font-extrabold text-foreground">$20</span>
                  <span className="text-sm text-muted-foreground ml-1.5">/month</span>
                </div>
                <ul className="space-y-2 text-xs text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-3.5 text-primary" />
                    <span>Unlimited credits (-1 sentinel value in KV)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-3.5 text-primary" />
                    <span>Unlimited projects & snapshots</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-3.5 text-primary" />
                    <span>Claude Sonnet 4.5 & Gemini 2.0 Pro</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-3.5 text-primary" />
                    <span>Custom domain deployments on Cloudflare Workers</span>
                  </li>
                </ul>
              </div>

              <Button className="w-full font-semibold">
                Upgrade to Pro
              </Button>
            </Card>
          </div>
        </div>
      </section>

      {/* ──────────────── Footer ──────────────── */}
      <footer className="border-t border-border py-10 px-4 text-xs text-muted-foreground">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="size-6 rounded-lg overflow-hidden glass-prominent flex items-center justify-center p-0.5 border border-border">
              <Image
                src="/icon.png"
                alt="DevSphere Logo"
                width={20}
                height={20}
                className="size-full object-contain rounded-md"
              />
            </div>
            <span className="text-foreground font-semibold">DevSphere</span>
            <span>— AI Software Engineering Workspace</span>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="hover:text-foreground transition-colors"
            >
              API Keys
            </button>
            <a href="#models" className="hover:text-foreground transition-colors">
              Models
            </a>
            <a href="#workflow" className="hover:text-foreground transition-colors">
              Workflow Engine
            </a>
          </div>
        </div>
      </footer>

      {/* Settings Modal Component */}
      <SettingsModal open={isSettingsOpen} onOpenChange={setIsSettingsOpen} />
    </div>
  );
}
