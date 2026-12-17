"use client";

import { useState } from "react";
import { ChevronDown, Zap, Crown, Star } from "lucide-react";
import { MODELS, DEFAULT_MODEL_ID, type ModelInfo, getSpeedBolts, getQualityStars } from "@/lib/models";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ModelSelectorProps {
  value: string;
  onChange: (modelId: string) => void;
  className?: string;
}

export function ModelSelector({ value, onChange, className }: ModelSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedModel = MODELS.find((m) => m.id === value) || MODELS.find((m) => m.id === DEFAULT_MODEL_ID)!;

  const providers = [...new Set(MODELS.map((m) => m.provider))];

  return (
    <div className={className}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg border border-input bg-background text-sm font-medium hover:bg-accent transition-colors"
      >
        <Zap className="size-4 text-primary" />
        <span>{selectedModel.name}</span>
        <span className="ml-auto text-[10px] text-muted-foreground font-mono">{selectedModel.creditCost} credit{selectedModel.creditCost > 1 ? "s" : ""}</span>
        {selectedModel.tier === "premium" && (
          <Crown className="size-3 text-primary" aria-hidden="true" />
        )}
        <ChevronDown className={`size-4 ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className="z-50 mt-1 w-80 rounded-xl border border-border bg-background shadow-2xl overflow-hidden">
          <div className="px-3 py-2 border-b border-border/50">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Select AI Model</span>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {providers.map((provider) => {
              const providerModels = MODELS.filter((m) => m.provider === provider);
              return (
                <div key={provider} className="px-3 py-2 border-b border-border/50">
                  <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">
                    {provider.charAt(0).toUpperCase() + provider.slice(1)}
                  </span>
                  <div className="space-y-1">
                    {providerModels.map((model) => (
                      <button
                        key={model.id}
                        onClick={() => {
                          onChange(model.id);
                          setIsOpen(false);
                        }}
                        className={cn(
                          "flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors w-full text-left",
                          value === model.id
                            ? "bg-primary/10 text-primary border-l-2 border-primary"
                            : "text-muted-foreground hover:bg-accent hover:text-foreground"
                        )}
                      >
                        {model.tier === "premium" && (
                          <Crown className="size-3 text-primary" aria-hidden="true" />
                        )}
                        <span>{model.name}</span>
                        <div className="ml-auto flex items-center gap-1 text-[10px] text-muted-foreground font-mono">
                          {Array.from({ length: getSpeedBolts(model.speed) }).map((_, i) => (
                            <Zap key={i} className="size-3" aria-hidden="true" />
                          ))}
                          {Array.from({ length: getQualityStars(model.quality) }).map((_, i) => (
                            <Star key={i} className="size-3" aria-hidden="true" />
                          ))}
                          {model.creditCost}c
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="px-3 py-2 border-t border-border/50">
            <span className="text-[10px] text-muted-foreground">
              Credits deducted after successful generation
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
