import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background p-4">
      {/* Background Ambient Mesh for Glass Refraction */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] h-[500px] rounded-full opacity-30 blur-3xl"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(220, 226, 232, 0.22) 0%, transparent 70%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-40 left-1/3 -translate-x-1/2 w-[600px] h-[500px] rounded-full opacity-20 blur-3xl"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(196, 160, 90, 0.12) 0%, transparent 70%)",
        }}
      />

      {/* Header Logo */}
      <div className="relative z-10 mb-8 flex flex-col items-center space-y-2">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-foreground transition-opacity hover:opacity-90"
        >
          <div className="size-9 rounded-2xl overflow-hidden glass-prominent flex items-center justify-center p-1.5 border border-white/14 shadow-md">
            <Image
              src="/icon.png"
              alt="DevSphere Logo"
              width={32}
              height={32}
              className="size-full object-contain rounded-xl"
              priority
            />
          </div>
          <span className="text-xl font-bold tracking-tight text-foreground">
            DevSphere
          </span>
        </Link>
        <p className="text-xs text-muted-foreground">
          AI Software Engineering Workspace
        </p>
      </div>

      {/* Auth Card Container */}
      <div className="relative z-10 flex flex-col items-center">
        {children}
      </div>

      {/* Back to Home Link */}
      <div className="relative z-10 mt-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to DevSphere Home</span>
        </Link>
      </div>
    </div>
  );
}
