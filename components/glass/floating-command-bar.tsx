"use client";

import React, { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MODELS, DEFAULT_MODEL_ID, type ModelInfo } from "@/lib/models";
import {
  Sparkles,
  ArrowRight,
  Terminal,
  Paperclip,
  ChevronDown,
  Layers,
  Zap,
  Check,
  Command,
} from "lucide-react";

interface FloatingCommandBarProps {
  onGenerate?: (prompt: string, modelId: string) => void;
  isGenerating?: boolean;
}

export function FloatingCommandBar({
  onGenerate,
  isGenerating = false,
}: FloatingCommandBarProps) {
  const [prompt, setPrompt] = useState("");
  const [selectedModel, setSelectedModel] = useState<string>(DEFAULT_MODEL_ID);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentModel = MODELS.find((m) => m.id === selectedModel) || MODELS[3]; // default gpt-4o-mini

  // Handle outside click for model dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Global hotkey Cmd+K to focus prompt
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        textareaRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!prompt.trim() || isGenerating) return;
    onGenerate?.(prompt.trim(), selectedModel);
  };

  const samplePrompts = [
    "Build a modern SaaS analytics dashboard with real-time charts and dark glass cards",
    "Create a Kanban task management app with drag-and-drop and priority tags",
    "Design an e-commerce storefront with product filters, cart sidebar and checkout modal",
  ];

  return (
    <div className="w-full max-w-3xl mx-auto space-y-3">
      {/* Liquid Glass Command Card */}
      <div
        className={cn(
          "relative rounded-2xl p-2",
          "glass-prominent",
          "transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
          "focus-within:border-primary/40 focus-within:shadow-[0_20px_50px_-10px_rgba(20,18,30,0.25)]"
        )}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-2">
          {/* Text Area */}
          <div className="relative px-3 pt-2">
            <textarea
              ref={textareaRef}
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder="Describe your application (e.g., 'Build an AI code review workspace with diff viewer and git logs')..."
              className={cn(
                "w-full resize-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground",
                "outline-none border-none font-normal leading-relaxed tracking-[-0.01em]",
                "scrollbar-none"
              )}
            />
          </div>

          {/* Action Row */}
          <div className="flex items-center justify-between gap-2 border-t border-border px-2 pt-1">
            <div className="flex items-center gap-1.5 relative" ref={dropdownRef}>
              {/* Model Selector Pill */}
              <button
                type="button"
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium",
                  "glass-control text-foreground hover:text-primary",
                  "focus-visible:ring-1 focus-visible:ring-ring"
                )}
                aria-haspopup="listbox"
                aria-expanded={isDropdownOpen}
              >
                <Sparkles className="size-3 text-primary" />
                <span>{currentModel.name}</span>
                <span className="text-[10px] text-muted-foreground tabular-nums">
                  ({currentModel.creditCost} credit{currentModel.creditCost > 1 ? "s" : ""})
                </span>
                <ChevronDown className="ml-0.5 size-3 text-muted-foreground" />
              </button>

              {/* Model Dropdown Menu */}
              {isDropdownOpen && (
                <div
                  role="listbox"
                  className={cn(
                    "absolute bottom-full mb-2 left-0 w-72 p-1.5 rounded-xl z-50",
                    "glass-prominent border border-border shadow-2xl",
                    "animate-in fade-in zoom-in-95 duration-150"
                  )}
                >
                  <div className="px-2 py-1 text-[10px] font-semibold tracking-wider uppercase text-muted-foreground">
                    Frontier AI Models
                  </div>
                  <div className="space-y-1 mt-1 max-h-56 overflow-y-auto">
                    {MODELS.map((model) => (
                      <button
                        key={model.id}
                        type="button"
                        role="option"
                        aria-selected={selectedModel === model.id}
                        onClick={() => {
                          setSelectedModel(model.id);
                          setIsDropdownOpen(false);
                        }}
                        className={cn(
                          "w-full flex items-center justify-between p-2 rounded-lg text-left text-xs transition-colors",
                          selectedModel === model.id
                            ? "bg-primary/10 text-foreground font-medium"
                            : "text-muted-foreground hover:bg-accent hover:text-foreground"
                        )}
                      >
                        <div className="flex flex-col gap-0.5">
                          <span className="flex items-center gap-1.5">
                            {model.name}
                            {model.tier === "premium" && (
                              <span className="rounded bg-primary/15 px-1 py-0.2 text-[9px] font-bold text-primary">
                                PRO
                              </span>
                            )}
                          </span>
                          <span className="line-clamp-1 text-[10px] text-muted-foreground">
                            {model.description}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                          {selectedModel === model.id && (
                            <Check className="mr-1 size-3.5 text-primary" />
                          )}
                          <span>{model.creditCost}c</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Protocol Badge */}
              <div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-muted-foreground font-mono">
                <Terminal className="size-3 text-muted-foreground" />
                <span>&lt;file path="..."&gt; parser</span>
              </div>
            </div>

            {/* Submit Button */}
            <div className="flex items-center gap-2">
              <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Command className="size-3" />
                <span>Return to generate</span>
              </span>
              <Button
                type="submit"
                size="sm"
                disabled={!prompt.trim() || isGenerating}
                className="font-semibold text-xs shadow-[inset_0_1px_0_0_rgba(255,255,255,0.8),0_2px_8px_rgba(0,0,0,0.3)]"
              >
                {isGenerating ? (
                  <>
                    <Zap className="size-3.5 animate-spin" />
                    <span>Orchestrating...</span>
                  </>
                ) : (
                  <>
                    <span>Generate</span>
                    <ArrowRight className="size-3.5" />
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      </div>

      {/* Suggested Fast Prompts */}
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-none py-0.5">
        <span className="shrink-0 text-[11px] font-medium text-muted-foreground">Try:</span>
        {samplePrompts.map((p, i) => (
          <button
            key={i}
            onClick={() => setPrompt(p)}
            className={cn(
              "shrink-0 px-2.5 py-1 rounded-lg text-xs text-muted-foreground hover:text-foreground",
              "glass-subtle hover:border-primary/30 transition-all",
              "text-left line-clamp-1 max-w-[280px]"
            )}
          >
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}
