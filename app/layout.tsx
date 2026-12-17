import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { cookies } from "next/headers";
import { ThemeProvider } from "@/components/theme-provider";
import type { Theme } from "@/components/theme-provider";
import "./globals.css";
import { cn } from "@/lib/utils";

const inter = Inter({subsets:['latin'],variable:'--font-sans'});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DevSphere — AI Software Engineering Workspace",
  description:
    "Build full-stack applications with AI agents through your entire software development lifecycle",
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: "/icon.png",
    apple: "/icon.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const savedTheme = (await cookies()).get("theme")?.value;
  const defaultTheme: Theme =
    savedTheme === "light" || savedTheme === "system" || savedTheme === "dark"
      ? savedTheme
      : "dark";
  const isDark = defaultTheme !== "light";

  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: "var(--primary)",
          colorBackground: "var(--card)",
          borderRadius: "0.75rem",
        },
        elements: {
          card: "glass-prominent border border-border shadow-2xl",
          formButtonPrimary:
            "bg-primary text-primary-foreground hover:bg-primary/90 transition-all font-semibold",
          headerTitle: "text-foreground font-bold",
          headerSubtitle: "text-muted-foreground text-xs",
          socialButtonsBlockButton:
            "glass-control text-foreground border-border hover:border-primary/40 hover:text-primary",
          formFieldLabel: "text-muted-foreground text-xs",
          formFieldInput:
            "glass-control text-foreground border-border focus:border-primary/40",
          footerActionLink: "text-primary hover:text-primary/80",
        },
      }}
    >
      <html
        lang="en"
        className={cn(isDark && "dark", "font-sans", inter.variable)}
        suppressHydrationWarning
      >
        <body
          className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
        >
          <ThemeProvider defaultTheme={defaultTheme}>{children}</ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
