"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Sparkles,
  Layers,
  History,
  TrendingUp,
  Cpu,
  ShieldCheck,
  Zap,
} from "lucide-react";

export function MetricsRow() {
  return (
    <div className="relative w-full max-w-5xl mx-auto my-8">
      {/* Subtle ambient mesh behind cards to demonstrate glass refraction physics */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-2 rounded-3xl opacity-60 blur-2xl"
        style={{
          background:
            "radial-gradient(ellipse at 20% 40%, rgba(196, 160, 90, 0.12) 0%, transparent 50%), radial-gradient(ellipse at 80% 60%, rgba(145, 142, 154, 0.12) 0%, transparent 50%)",
        }}
      />

      <div className="relative grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Credit & Quota System */}
        <Card variant="glass" className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground tracking-wide uppercase">
              Credit Balance
            </span>
            <div className="flex items-center justify-center size-8 rounded-lg glass-control text-primary">
              <Zap className="size-4" />
            </div>
          </div>

          <div className="mt-4">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight text-foreground tabular-nums">
                50
              </span>
              <span className="text-sm font-medium text-muted-foreground tabular-nums">
                / 50 credits
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
              <span className="flex items-center gap-1 text-primary font-medium">
                <ShieldCheck className="size-3.5" />
                Post-success deduction
              </span>
              <Badge variant="glass" className="text-[10px] py-0 px-1.5">Free</Badge>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/6 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Lazy reset on next cycle</span>
            <span className="text-foreground hover:text-primary cursor-pointer font-medium">
              Upgrade →
            </span>
          </div>
        </Card>

        {/* Card 2: Multi-Agent Fleet Status */}
        <Card variant="glass" className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground tracking-wide uppercase">
              Multi-Agent Fleet
            </span>
            <div className="flex items-center justify-center size-8 rounded-lg glass-control text-primary">
              <Cpu className="size-4" />
            </div>
          </div>

          <div className="mt-4">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight text-foreground tabular-nums">
                14
              </span>
              <span className="text-sm font-medium text-muted-foreground">
                Specialized agents
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
              <span className="inline-block size-2 rounded-full bg-primary animate-pulse" />
              <span>Planner, Architect, Coder, DB, DevOps</span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/6 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Orchestrator pipeline</span>
            <span className="text-primary font-medium">Auto-delegation</span>
          </div>
        </Card>

        {/* Card 3: Snapshots & Versioning */}
        <Card variant="glass" className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground tracking-wide uppercase">
              Cloudflare R2 Snapshots
            </span>
            <div className="flex items-center justify-center size-8 rounded-lg glass-control text-muted-foreground">
              <History className="size-4" />
            </div>
          </div>

          <div className="mt-4">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight text-foreground tabular-nums">
                100%
              </span>
              <span className="text-sm font-medium text-muted-foreground">
                Immutable
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
              <span>Non-destructive rollbacks</span>
              <span className="text-primary font-mono">v0 → vN</span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/6 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>KV metadata + R2 storage</span>
            <span className="text-foreground">Diff & Restore</span>
          </div>
        </Card>
      </div>
    </div>
  );
}
