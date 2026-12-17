import type { ProjectFile } from "@/types/project";

export function getDefaultProjectFiles(projectName: string): ProjectFile[] {
  return [
    {
      path: "src/App.tsx",
      content: `/**
 * App.tsx — Main application component.
 * Start building by describing what you want in the prompt bar.
 */

export default function App() {
  return (
    <div className="min-h-screen bg-[#171c22] text-[#e1e5e9] flex items-center justify-center p-6">
      <div className="text-center max-w-md space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-[#d8b66a]">
          ${projectName}
        </h1>
        <p className="text-sm text-[#b9c0c7]">
          Initialized at version 0. Describe features or components to start generating with AI models.
        </p>
      </div>
    </div>
  );
}
`,
    },
    {
      path: "src/index.tsx",
      content: `import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
`,
    },
    {
      path: "src/index.css",
      content: `* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: system-ui, -apple-system, sans-serif;
  background-color: #171c22;
  color: #e1e5e9;
}
`,
    },
    {
      path: "package.json",
      content: JSON.stringify(
        {
          name: "project",
          private: true,
          version: "0.0.0",
          type: "module",
          dependencies: {
            react: "^18.2.0",
            "react-dom": "^18.2.0",
            "lucide-react": "^0.511.0",
          },
          devDependencies: {
            "@types/react": "^18.2.0",
            "@types/react-dom": "^18.2.0",
            tailwindcss: "^3.4.0",
            typescript: "^5.0.0",
          },
        },
        null,
        2
      ) + "\n",
    },
  ];
}
