import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    optimizePackageImports: ["lucide-react", "@monaco-editor/react"],
  },
};

export default nextConfig;
