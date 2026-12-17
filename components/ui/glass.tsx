"use client";

import React, { createContext, useContext, forwardRef } from "react";
import { cn } from "@/lib/utils";

/**
 * GlassSystemProvider & Glass primitives
 * Inspired by alexburlis/glassyui and moekoelueker/open-glass-ui.
 * Follows strict optical physics:
 * 1. Translucent alpha fill
 * 2. Backdrop blur & saturation
 * 3. Semi-transparent crisp rim
 * 4. Inset bevel catch-light + soft ground shadow
 */

interface GlassSystemContextValue {
  theme: "dark" | "light";
  blurIntensity: "subtle" | "normal" | "intense";
}

const GlassSystemContext = createContext<GlassSystemContextValue>({
  theme: "dark",
  blurIntensity: "normal",
});

export function GlassSystemProvider({
  children,
  theme = "dark",
  blurIntensity = "normal",
}: {
  children: React.ReactNode;
  theme?: "dark" | "light";
  blurIntensity?: "subtle" | "normal" | "intense";
}) {
  return (
    <GlassSystemContext.Provider value={{ theme, blurIntensity }}>
      {children}
    </GlassSystemContext.Provider>
  );
}

export const useGlassSystem = () => useContext(GlassSystemContext);

export interface GlassProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "prominent" | "frosted" | "subtle" | "ghost" | "control";
  interactive?: boolean;
  elevation?: 1 | 2 | 3;
}

export const Glass = forwardRef<HTMLDivElement, GlassProps>(
  (
    {
      className,
      variant = "frosted",
      interactive = false,
      elevation = 1,
      children,
      ...props
    },
    ref
  ) => {
    const variantClasses = {
      prominent: "glass-prominent",
      frosted: "glass-frosted",
      subtle: "glass-subtle",
      ghost: "glass-ghost",
      control: "glass-control",
    }[variant];

    return (
      <div
        ref={ref}
        className={cn(
          "relative overflow-hidden rounded-2xl",
          variantClasses,
          interactive &&
            "cursor-pointer active:scale-[0.99] transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]",
          elevation === 2 && "shadow-2xl",
          elevation === 3 && "shadow-[0_24px_50px_-12px_rgba(0,0,0,0.7)]",
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);
Glass.displayName = "Glass";

export interface GlassButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "prominent" | "frosted" | "ghost" | "destructive";
  size?: "sm" | "md" | "lg";
}

export const GlassButton = forwardRef<HTMLButtonElement, GlassButtonProps>(
  (
    {
      className,
      variant = "frosted",
      size = "md",
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const sizeClasses = {
      sm: "h-8 px-3 text-xs gap-1.5",
      md: "h-9 px-4 text-sm gap-2",
      lg: "h-11 px-5 text-base gap-2.5",
    }[size];

    const variantClasses = {
      prominent:
        "bg-secondary text-foreground hover:bg-accent border-border hover:border-primary/40 shadow-[inset_0_1px_0_0_var(--glass-rim)]",
      frosted:
        "bg-card text-foreground hover:bg-secondary border-border hover:border-primary/40 shadow-[inset_0_1px_0_0_var(--glass-rim)]",
      ghost:
        "bg-transparent text-muted-foreground hover:bg-accent border-transparent hover:border-border",
      destructive:
        "bg-destructive text-destructive-foreground hover:bg-destructive/90 border-border",
    }[variant];

    return (
      <button
        ref={ref}
        disabled={disabled}
        className={cn(
          "inline-flex items-center justify-center font-medium rounded-xl border",
          "backdrop-blur-md backdrop-saturate-150 tracking-[-0.01em]",
          "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          "transition-all duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]",
          "active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none disabled:active:scale-100",
          sizeClasses,
          variantClasses,
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);
GlassButton.displayName = "GlassButton";
