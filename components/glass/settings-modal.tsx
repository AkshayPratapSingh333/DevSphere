"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import {
  Key,
  Shield,
  CreditCard,
  Check,
  Cpu,
  Layers,
  Sparkles,
  Sliders,
} from "lucide-react";

interface SettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SettingsModal({ open, onOpenChange }: SettingsModalProps) {
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onOpenChange(false);
    }, 600);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center size-8 rounded-lg glass-control text-primary">
              <Sliders className="size-4" />
            </div>
            <div>
              <DialogTitle>Workspace Settings</DialogTitle>
              <DialogDescription>
                Configure multi-provider model keys, quotas, and engine behavior.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* shadcn Tabs Component */}
        <Tabs defaultValue="keys" className="w-full">
          <TabsList variant="glass" className="w-full grid grid-cols-3">
            <TabsTrigger value="keys">API Keys</TabsTrigger>
            <TabsTrigger value="plan">Credits & Tier</TabsTrigger>
            <TabsTrigger value="engine">Protocol & Parser</TabsTrigger>
          </TabsList>

          {/* Tab 1: API Keys */}
          <TabsContent value="keys" className="space-y-3.5 my-3">
            <p className="text-xs text-muted-foreground">
              DevSphere Worker routes securely using Cloudflare Secrets or direct BYOK keys.
            </p>
            {[
              {
                provider: "Anthropic",
                keyName: "ANTHROPIC_API_KEY",
                placeholder: "sk-ant-api03-...",
                models: "Claude Sonnet 4.5, Haiku 3.5",
              },
              {
                provider: "OpenAI",
                keyName: "OPENAI_API_KEY",
                placeholder: "sk-proj-...",
                models: "GPT-4o, GPT-4o Mini",
              },
              {
                provider: "Google AI",
                keyName: "GOOGLE_AI_API_KEY",
                placeholder: "AIzaSy...",
                models: "Gemini 2.0 Flash, Gemini 2.0 Pro",
              },
              {
                provider: "DeepSeek",
                keyName: "DEEPSEEK_API_KEY",
                placeholder: "sk-...",
                models: "DeepSeek V3, DeepSeek R1",
              },
            ].map((p) => (
              <div key={p.provider} className="p-3 rounded-xl glass-subtle border border-white/6 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-foreground">{p.provider}</span>
                  <span className="text-[10px] text-muted-foreground font-mono">{p.models}</span>
                </div>
                <Input
                  variant="glass"
                  type="password"
                  defaultValue="••••••••••••••••••••••••••••••••"
                  className="font-mono text-xs"
                />
              </div>
            ))}
          </TabsContent>

          {/* Tab 2: Credits & Quotas */}
          <TabsContent value="plan" className="space-y-4 my-3">
            <div className="p-4 rounded-xl glass-prominent border border-white/10 flex items-center justify-between">
              <div>
                <Badge variant="emerald">Active Plan</Badge>
                <h4 className="text-base font-semibold text-foreground mt-1.5">Free Tier</h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  50 credits per billing period · 3 projects max · Fast models included
                </p>
              </div>
              <Button size="sm" variant="outline">
                Switch to Pro
              </Button>
            </div>

            <div className="p-3 rounded-xl glass-subtle border border-white/6 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Current Period Usage</span>
                <span className="text-foreground font-mono font-medium">0 / 50 Credits</span>
              </div>
              <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                <div className="h-full w-0 bg-primary" />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Credits are strictly deducted post-generation after successful file validation.
              </p>
            </div>
          </TabsContent>

          {/* Tab 3: Engine */}
          <TabsContent value="engine" className="space-y-3 my-3 text-xs text-muted-foreground">
            <div className="p-3 rounded-xl glass-subtle border border-white/6 space-y-1">
              <span className="font-semibold text-foreground">AI File Protocol</span>
              <p className="text-muted-foreground leading-relaxed text-[11px]">
                Enforces strict XML-style <code>&lt;file path=&quot;...&quot;&gt;</code> blocks defined in{" "}
                <code>worker/src/ai/system-prompt.ts</code>. Strips markdown fences, verifies paths against directory traversal, and creates immutable snapshot checkpoints.
              </p>
            </div>
            <div className="p-3 rounded-xl glass-subtle border border-white/6 space-y-1">
              <span className="font-semibold text-foreground">Merge Policy</span>
              <p className="text-muted-foreground leading-relaxed text-[11px]">
                Incremental patching: only modified files are updated; unchanged files persist without token loss.
              </p>
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleSave}>
            {saved ? (
              <>
                <Check className="mr-1 size-3.5 text-primary" />
                Saved
              </>
            ) : (
              "Save Preferences"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
