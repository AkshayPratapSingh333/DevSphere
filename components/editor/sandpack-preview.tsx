"use client";

import { Sandpack, type SandpackThemeProp } from "@codesandbox/sandpack-react";
import { useMemo } from "react";
import type { ProjectFile } from "@/types/project";

interface SandpackPreviewProps {
  files: ProjectFile[];
  activeFile: string | null;
}

export function SandpackPreview({ files, activeFile }: SandpackPreviewProps) {
  const sandpackFiles = useMemo(() => {
    const fileMap: Record<string, { code: string }> = {};
    for (const file of files) {
      fileMap[`/${file.path}`] = { code: file.content };
    }
    if (!fileMap["/index.html"]) {
      fileMap["/index.html"] = {
        code: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>DevSphere Preview</title>
    <script type="module" src="/src/main.tsx"></script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`,
      };
    }
    return fileMap;
  }, [files]);

  const entryFile = useMemo(() => {
    const candidates = [
      "/src/main.tsx",
      "/src/main.jsx",
      "/src/index.tsx",
      "/src/index.jsx",
      "/App.tsx",
      "/App.jsx",
    ];
    for (const candidate of candidates) {
      if (sandpackFiles[candidate]) return candidate;
    }
    if (activeFile && sandpackFiles[`/${activeFile}`]) return `/${activeFile}`;
    return Object.keys(sandpackFiles)[0] || "/index.html";
  }, [sandpackFiles, activeFile]);
  const template = /\.tsx?$/.test(entryFile) ? "react-ts" : "react";

  const customTheme = useMemo<SandpackThemeProp>(
    () => ({
      colors: {
        surface1: "#171c22",
        surface2: "#1c232d",
        surface3: "#232e3a",
        accent: "#d8b66a",
      },
      syntax: {
        plain: "#e1e5e9",
        comment: "#7d8791",
        keyword: "#d8b66a",
        tag: "#d8b66a",
        punctuation: "#b9c0c7",
        definition: "#8fb58f",
        property: "#d8b66a",
        static: "#c9b17d",
        string: "#c9b17d",
      },
      font: {
        body: "var(--font-geist-sans), sans-serif",
        mono: "var(--font-geist-mono), monospace",
        size: "13px",
        lineHeight: "1.5",
      },
    }),
    []
  );

  return (
    <Sandpack
      files={sandpackFiles}
      template={template}
      theme={customTheme}
      options={{
        activeFile: entryFile,
        showLineNumbers: true,
        showTabs: true,
        showNavigator: false,
        editorHeight: "100%",
      }}
    />
  );
}
