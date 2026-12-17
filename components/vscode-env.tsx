"use client";

import Editor, { type BeforeMount } from "@monaco-editor/react";
import {
  ChevronRight,
  Bot,
  Eye,
  FileCode2,
  FilePlus2,
  Folder,
  FolderOpen,
  FolderPlus,
  Play,
  Plus,
  Save,
  Square,
  Terminal as TerminalIcon,
  Trash2,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ChatAssistant } from "@/components/chat-assistant";
import { Terminal } from "@/components/terminal";
import { ModelSelector } from "@/components/dashboard/model-selector";
import { useTheme } from "@/components/theme-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { chatApi, projectsApi } from "@/app/lib/api";
import { SandpackPreview } from "@/components/editor/sandpack-preview";
import { getDefaultProjectFiles } from "@/lib/default-project";
import type { Project, ProjectFile } from "@/types/project";
import type { ModelInfo } from "@/lib/models";

const STORAGE_KEY = "devsphere.workspace.v1";

interface VSCodeEnvProps {
  projectId?: string;
  projectVersion?: number;
  projectName?: string;
  initialFiles?: ProjectFile[];
  onProjectUpdate?: (project: Project) => void;
}

type TreeNode = {
  name: string;
  path: string;
  kind: "file" | "folder";
  children?: TreeNode[];
};

type StoredWorkspace = {
  files: ProjectFile[];
  folders: string[];
};

const IGNORED_DIRECTORY_NAMES = new Set([
  ".git",
  ".next",
  ".turbo",
  "build",
  "dist",
  "node_modules",
]);
const TEXT_FILE_EXTENSIONS = new Set([
  "astro", "bash", "c", "cc", "cpp", "css", "csv", "cxx", "dart", "go",
  "h", "hh", "hpp", "htm", "html", "java", "js", "json", "jsonc", "jsx",
  "md", "mdx", "mjs", "mts", "php", "ps1", "py", "rb", "rs", "sass",
  "scss", "sh", "sql", "svelte", "swift", "toml", "ts", "tsx", "txt",
  "vue", "xml", "yaml", "yml",
]);
const TEXT_FILE_NAMES = new Set([
  ".editorconfig",
  ".env.example",
  ".gitignore",
  ".npmrc",
  "dockerfile",
  "license",
  "makefile",
  "readme",
]);
const MAX_IMPORTED_FILES = 1000;
const MAX_IMPORTED_FILE_SIZE = 2 * 1024 * 1024;
const MAX_IMPORTED_TOTAL_SIZE = 20 * 1024 * 1024;

type DirectoryPickerWindow = Window & {
  showDirectoryPicker?: (options: {
    mode: "readwrite";
  }) => Promise<FileSystemDirectoryHandle>;
};

function isDirectoryHandle(handle: FileSystemHandle): handle is FileSystemDirectoryHandle {
  return handle.kind === "directory";
}

function isFileHandle(handle: FileSystemHandle): handle is FileSystemFileHandle {
  return handle.kind === "file";
}

function isSafeRelativePath(path: string) {
  return (
    path.length > 0 &&
    !path.startsWith("/") &&
    !path.includes("\\") &&
    path.split("/").every(
      (segment) =>
        segment !== "" &&
        segment !== "." &&
        segment !== ".." &&
        !/[<>:"|?*\u0000-\u001f]/.test(segment) &&
        !/[. ]$/.test(segment)
    )
  );
}

function isEditableTextFile(name: string) {
  const normalized = name.toLowerCase();
  if (normalized.startsWith(".env") && normalized !== ".env.example") return false;
  if (/\.(pem|key|p12|pfx|crt|cer)$/i.test(name)) return false;
  if (TEXT_FILE_NAMES.has(normalized)) return true;
  const extension = normalized.split(".").pop();
  return extension !== normalized && extension !== undefined && TEXT_FILE_EXTENSIONS.has(extension);
}

async function readLocalDirectory(
  root: FileSystemDirectoryHandle
): Promise<{ workspace: StoredWorkspace; skipped: number }> {
  const files: ProjectFile[] = [];
  const folders: string[] = [];
  let skipped = 0;
  let totalSize = 0;

  const visit = async (directory: FileSystemDirectoryHandle, parentPath: string) => {
    for await (const [name, entry] of directory.entries()) {
      const path = [parentPath, name].filter(Boolean).join("/");
      if (!isSafeRelativePath(path)) {
        throw new Error(`The selected folder contains an invalid relative path: "${path}".`);
      }
      if (isDirectoryHandle(entry)) {
        if (IGNORED_DIRECTORY_NAMES.has(name.toLowerCase())) continue;
        folders.push(path);
        await visit(entry, path);
        continue;
      }

      if (!isFileHandle(entry)) {
        throw new Error(`Unsupported file system entry at "${path}".`);
      }
      if (!isEditableTextFile(name) || files.length >= MAX_IMPORTED_FILES) {
        skipped += 1;
        continue;
      }
      const file = await entry.getFile();
      if (
        file.size > MAX_IMPORTED_FILE_SIZE ||
        totalSize + file.size > MAX_IMPORTED_TOTAL_SIZE
      ) {
        skipped += 1;
        continue;
      }
      files.push({ path, content: await file.text() });
      totalSize += file.size;
    }
  };

  await visit(root, "");
  return { workspace: { files, folders }, skipped };
}

async function writeLocalDirectory(
  root: FileSystemDirectoryHandle,
  files: ProjectFile[],
  folders: string[]
) {
  const getDirectory = async (path: string) => {
    let directory = root;
    for (const segment of path.split("/").filter(Boolean)) {
      directory = await directory.getDirectoryHandle(segment, { create: true });
    }
    return directory;
  };

  for (const folder of folders) {
    await getDirectory(folder);
  }
  for (const file of files) {
    const separator = file.path.lastIndexOf("/");
    const parentPath = separator === -1 ? "" : file.path.slice(0, separator);
    const fileName = separator === -1 ? file.path : file.path.slice(separator + 1);
    const directory = await getDirectory(parentPath);
    const fileHandle = await directory.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(file.content);
    await writable.close();
  }
}

function isStoredProjectFile(value: unknown): value is ProjectFile {
  return (
    typeof value === "object" &&
    value !== null &&
    "path" in value &&
    typeof value.path === "string" &&
    isSafeRelativePath(value.path) &&
    "content" in value &&
    typeof value.content === "string"
  );
}

function isStoredWorkspace(value: unknown): value is StoredWorkspace {
  if (typeof value !== "object" || value === null || !("files" in value) || !("folders" in value)) {
    return false;
  }

  if (!Array.isArray(value.files) || !Array.isArray(value.folders)) return false;
  const files = value.files.filter(isStoredProjectFile);
  const folders = value.folders.filter(
    (folder): folder is string => typeof folder === "string" && isSafeRelativePath(folder)
  );
  if (files.length !== value.files.length || folders.length !== value.folders.length) return false;

  const filePaths = files.map((file) => file.path.toLowerCase());
  const folderPaths = folders.map((folder) => folder.toLowerCase());
  return (
    new Set(filePaths).size === filePaths.length &&
    new Set(folderPaths).size === folderPaths.length &&
    !filePaths.some((path) => folderPaths.includes(path))
  );
}

function findProjectFile(fromPath: string, requestedPath: string, files: ProjectFile[]) {
  if (
    !requestedPath ||
    requestedPath.startsWith("//") ||
    /^[a-z][a-z\d+.-]*:/i.test(requestedPath)
  ) {
    return undefined;
  }

  let path = requestedPath.split(/[?#]/, 1)[0];
  try {
    path = decodeURIComponent(path);
  } catch {
    return undefined;
  }
  const segments = path.startsWith("/")
    ? []
    : fromPath.split("/").slice(0, -1);
  for (const segment of path.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") {
      if (segments.length === 0) return undefined;
      segments.pop();
      continue;
    }
    segments.push(segment);
  }
  const normalizedPath = segments.join("/");
  return files.find((file) => file.path === normalizedPath);
}

function createHtmlPreviewDocument(entry: ProjectFile, files: ProjectFile[]) {
  const document = new DOMParser().parseFromString(entry.content, "text/html");
  let blockedResources = 0;
  const contentPolicy = document.createElement("meta");
  contentPolicy.httpEquiv = "Content-Security-Policy";
  contentPolicy.content =
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'";
  document.head.prepend(contentPolicy);

  document.querySelectorAll<HTMLLinkElement>('link[rel~="stylesheet"][href]').forEach((link) => {
    const stylesheet = findProjectFile(
      entry.path,
      link.getAttribute("href") ?? "",
      files
    );
    if (!stylesheet) {
      link.remove();
      blockedResources += 1;
      return;
    }

    const style = document.createElement("style");
    style.textContent = stylesheet.content;
    link.replaceWith(style);
  });

  document.querySelectorAll<HTMLScriptElement>("script[src]").forEach((script) => {
    const scriptPath = script.getAttribute("src") ?? "";
    const source = findProjectFile(entry.path, scriptPath, files);
    if (!source || script.type === "module") {
      script.remove();
      blockedResources += 1;
      return;
    }

    script.removeAttribute("src");
    script.textContent = source.content;
  });

  document.querySelectorAll<HTMLImageElement>("img[src]").forEach((image) => {
    if (!image.src.startsWith("data:")) {
      image.removeAttribute("src");
      blockedResources += 1;
    }
  });

  return {
    html: `<!doctype html>${document.documentElement.outerHTML}`,
    blockedResources,
  };
}

function buildFileTree(files: ProjectFile[], folders: string[]): TreeNode[] {
  const root: TreeNode = { name: "", path: "", kind: "folder", children: [] };
  const nodes = new Map<string, TreeNode>([["", root]]);
  const folderPaths = new Set(folders);
  const getParentPath = (path: string) => {
    const separator = path.lastIndexOf("/");
    return separator === -1 ? "" : path.slice(0, separator);
  };

  for (const file of files) {
    let parentPath = getParentPath(file.path);
    while (parentPath) {
      folderPaths.add(parentPath);
      parentPath = getParentPath(parentPath);
    }
  }
  for (const folder of folders) {
    let parentPath = getParentPath(folder);
    while (parentPath) {
      folderPaths.add(parentPath);
      parentPath = getParentPath(parentPath);
    }
  }

  for (const path of [...folderPaths].sort((a, b) => a.split("/").length - b.split("/").length)) {
    const parentPath = getParentPath(path);
    const parent = nodes.get(parentPath) ?? root;
    const node: TreeNode = {
      name: path.slice(path.lastIndexOf("/") + 1),
      path,
      kind: "folder",
      children: [],
    };
    parent.children?.push(node);
    nodes.set(path, node);
  }

  for (const file of files) {
    const parentPath = getParentPath(file.path);
    const parent = nodes.get(parentPath) ?? root;
    parent.children?.push({
      name: file.path.slice(file.path.lastIndexOf("/") + 1),
      path: file.path,
      kind: "file",
    });
  }

  const sortNodes = (items: TreeNode[]) => {
    items.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === "folder" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    items.forEach((node) => node.children && sortNodes(node.children));
  };

  sortNodes(root.children ?? []);
  return root.children ?? [];
}

function getLanguage(path: string) {
  const extension = path.split(".").pop()?.toLowerCase();
  const languages: Record<string, string> = {
    bash: "shell",
    c: "cpp",
    cc: "cpp",
    cpp: "cpp",
    cxx: "cpp",
    css: "css",
    csv: "plaintext",
    go: "go",
    html: "html",
    htm: "html",
    java: "java",
    js: "javascript",
    json: "json",
    jsonc: "json",
    jsx: "javascript",
    md: "markdown",
    mdx: "markdown",
    php: "php",
    py: "python",
    ps1: "powershell",
    rb: "ruby",
    rs: "rust",
    sass: "scss",
    scss: "scss",
    sh: "shell",
    sql: "sql",
    swift: "swift",
    ts: "typescript",
    tsx: "typescript",
    xml: "xml",
    yaml: "yaml",
    yml: "yaml",
  };
  return extension ? languages[extension] ?? "plaintext" : "plaintext";
}

function defineEditorTheme(monaco: Parameters<BeforeMount>[0]) {
  monaco.editor.defineTheme("devsphere-slate-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": "#1E1E1E",
      "editor.foreground": "#D4D4D4",
      "editorLineNumber.foreground": "#858585",
      "editorLineNumber.activeForeground": "#C6C6C6",
      "editor.selectionBackground": "#264F78",
      "editor.lineHighlightBackground": "#2A2D2E",
    },
  });
  monaco.editor.defineTheme("devsphere-slate-light", {
    base: "vs",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": "#F5F6F8",
      "editor.foreground": "#1F2328",
      "editorLineNumber.foreground": "#8C959E",
      "editorLineNumber.activeForeground": "#1F2328",
      "editor.selectionBackground": "#ADD6FF",
      "editor.lineHighlightBackground": "#EAECEF",
    },
  });
}

function FileTree({
  nodes,
  expandedFolders,
  selectedPath,
  onToggleFolder,
  onSelectFile,
  depth = 0,
}: {
  nodes: TreeNode[];
  expandedFolders: Set<string>;
  selectedPath: string;
  onToggleFolder: (path: string) => void;
  onSelectFile: (path: string) => void;
  depth?: number;
}) {
  return (
    <>
      {nodes.map((node) => {
        const isExpanded = expandedFolders.has(node.path);
        const isSelected = selectedPath === node.path;
        return (
          <div key={node.path}>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  node.kind === "folder" ? onToggleFolder(node.path) : onSelectFile(node.path)
                }
                className={cn(
                  "flex h-7 w-full items-center gap-1.5 rounded px-2 text-left text-xs transition-colors hover:bg-accent/70",
                  isSelected && node.kind === "file" && "bg-primary/15 text-primary",
                  node.kind === "folder" && "text-muted-foreground hover:text-foreground"
                )}
                style={{ paddingLeft: `${10 + depth * 14}px` }}
                aria-expanded={node.kind === "folder" ? isExpanded : undefined}
              >
                {node.kind === "folder" ? (
                  <>
                    <ChevronRight className={cn("size-3 shrink-0 transition-transform", isExpanded && "rotate-90")} />
                    {isExpanded ? <FolderOpen className="size-3.5 shrink-0 text-primary" /> : <Folder className="size-3.5 shrink-0" />}
                  </>
                ) : (
                  <FileCode2 className="ml-[18px] size-3.5 shrink-0 text-muted-foreground" />
                )}
                <span className="truncate">{node.name}</span>
              </button>
              {node.kind === "file" && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    void handleDeleteFile(node.path);
                  }}
                  className="shrink-0 p-1 rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  aria-label={`Delete ${node.name}`}
                >
                  <Trash2 className="size-3" />
                </button>
              )}
            </div>
            {node.kind === "folder" && isExpanded && node.children && (
              <FileTree
                nodes={node.children}
                expandedFolders={expandedFolders}
                selectedPath={selectedPath}
                onToggleFolder={onToggleFolder}
                onSelectFile={onSelectFile}
                depth={depth + 1}
              />
            )}
          </div>
        );
      })}
    </>
  );
}

export function VSCodeEnv({
  projectId,
  projectVersion,
  projectName = "My App",
  initialFiles: projectFiles,
  onProjectUpdate,
}: VSCodeEnvProps = {}) {
  const initialFiles = useMemo(
    () => projectFiles ?? getDefaultProjectFiles(projectName),
    [projectFiles, projectName]
  );
  const firstFilePath = initialFiles[0]?.path ?? "";
  const initialFileFolder =
    firstFilePath.lastIndexOf("/") === -1
      ? ""
      : firstFilePath.slice(0, firstFilePath.lastIndexOf("/"));
  const initialExpandedFolders = useMemo(() => {
    if (!projectFiles) return new Set(["src"]);
    const folders = new Set<string>();
    for (const file of initialFiles) {
      const segments = file.path.split("/");
      for (let index = 1; index < segments.length; index += 1) {
        folders.add(segments.slice(0, index).join("/"));
      }
    }
    return folders;
  }, [initialFiles, projectFiles]);
  const workspaceStorageKey = projectId
    ? `${STORAGE_KEY}:${projectId}:v${projectVersion ?? 0}`
    : STORAGE_KEY;
  const [files, setFiles] = useState<ProjectFile[]>(initialFiles);
  const [folders, setFolders] = useState<string[]>(projectFiles ? [] : ["src"]);
  const [workspaceName, setWorkspaceName] = useState(projectName);
  const [directoryHandle, setDirectoryHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [selectedPath, setSelectedPath] = useState(firstFilePath);
  const [selectedFolder, setSelectedFolder] = useState(initialFileFolder);
  const [selectedModel, setSelectedModel] = useState<string>("openrouter:google/gemma-4-31b-it:free");
  const [chatConversations, setChatConversations] = useState<Record<string, Array<{role: string; content: string}>>>({});
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [loadedChatMessages, setLoadedChatMessages] = useState<
    Array<{ role: "user" | "assistant"; content: string }> | undefined
  >(undefined);
  const [openTabs, setOpenTabs] = useState(firstFilePath ? [firstFilePath] : []);
  const [expandedFolders, setExpandedFolders] = useState(initialExpandedFolders);
  const [isLoaded, setIsLoaded] = useState(false);
  const [storageMessage, setStorageMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [folderSaveStatus, setFolderSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [dbSaveStatus, setDbSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const pendingFileSavesRef = useRef<Map<string, number>>(new Map());
  const [isPlaying, setIsPlaying] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [editorWidth, setEditorWidth] = useState(58);
  const [explorerWidth, setExplorerWidth] = useState(230);
  const [previewHeight, setPreviewHeight] = useState(48);
  const [creating, setCreating] = useState<"file" | "folder" | null>(null);
  const [newName, setNewName] = useState("");
  const [creationError, setCreationError] = useState("");
  const [dragging, setDragging] = useState(false);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const mainPanelsRef = useRef<HTMLDivElement>(null);
  const rightPanelRef = useRef<HTMLDivElement>(null);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());
  const saveVersionRef = useRef(0);
  const skipNextDirectorySync = useRef(false);
  const dragMode = useRef<"explorer" | "columns" | "rows" | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const directoryInputRef = useRef<HTMLInputElement>(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  useEffect(() => {
    // When backend files are loaded for a project, PostgreSQL is the source of truth.
    if (projectId && projectFiles && projectFiles.length > 0) {
      setIsLoaded(true);
      return;
    }
    try {
      const saved = window.localStorage.getItem(workspaceStorageKey);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (!isStoredWorkspace(parsed)) {
          throw new Error("Saved workspace has an invalid format.");
        }
        setWorkspaceName(projectName);
        setFiles(parsed.files);
        setFolders(parsed.folders);
        if (parsed.files.length > 0) {
          setSelectedPath(parsed.files[0].path);
          setOpenTabs([parsed.files[0].path]);
          const separator = parsed.files[0].path.lastIndexOf("/");
          setSelectedFolder(separator === -1 ? "" : parsed.files[0].path.slice(0, separator));
        } else {
          setSelectedPath("");
          setOpenTabs([]);
          setSelectedFolder("");
        }
        setExpandedFolders(new Set(["src", ...parsed.folders]));
      }
    } catch (error) {
      console.error("Could not load the saved workspace.", error);
      setStorageMessage("Saved workspace could not be loaded. Current project files are shown.");
    } finally {
      setIsLoaded(true);
    }
  }, [projectId, projectFiles, projectName, workspaceStorageKey]);

  useEffect(() => {
    if (!isLoaded) return;
    if (directoryHandle) return;
    try {
      window.localStorage.setItem(workspaceStorageKey, JSON.stringify({ files, folders }));
      setSaveError("");
    } catch (error) {
      console.error("Could not save the workspace.", error);
      setSaveError("Workspace changes could not be saved in this browser.");
    }
  }, [files, folders, isLoaded, directoryHandle, workspaceStorageKey]);

  useEffect(() => {
    if (!isLoaded || !directoryHandle) return;
    if (skipNextDirectorySync.current) {
      skipNextDirectorySync.current = false;
      return;
    }
    const saveVersion = ++saveVersionRef.current;
    setFolderSaveStatus("saving");
    const timer = window.setTimeout(() => {
      const write = () =>
        saveVersion === saveVersionRef.current
          ? writeLocalDirectory(directoryHandle, files, folders)
          : Promise.resolve();
      const nextWrite = writeQueueRef.current.then(write, write);
      writeQueueRef.current = nextWrite;
      void nextWrite
        .then(() => {
          if (saveVersion === saveVersionRef.current) {
            setSaveError("");
            setFolderSaveStatus("saved");
          }
        })
        .catch((error: unknown) => {
          if (saveVersion !== saveVersionRef.current) return;
          console.error("Could not save changes to the selected folder.", error);
          setSaveError("Could not save to the selected folder. Check its write permission.");
          setFolderSaveStatus("idle");
        });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [directoryHandle, files, folders, isLoaded]);

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const workspace = workspaceRef.current;
      if (!workspace || !dragMode.current) return;

      const bounds = workspace.getBoundingClientRect();
      if (dragMode.current === "explorer") {
        setExplorerWidth(Math.max(170, Math.min(390, event.clientX - bounds.left)));
      } else if (dragMode.current === "columns" && mainPanelsRef.current) {
        const panelBounds = mainPanelsRef.current.getBoundingClientRect();
        if (panelBounds.width <= 0) return;
        const width = ((event.clientX - panelBounds.left) / panelBounds.width) * 100;
        setEditorWidth(Math.max(25, Math.min(75, width)));
      } else if (dragMode.current === "rows" && rightPanelRef.current) {
        const panelBounds = rightPanelRef.current.getBoundingClientRect();
        if (panelBounds.height <= 0) return;
        const height = ((event.clientY - panelBounds.top) / panelBounds.height) * 100;
        setPreviewHeight(Math.max(25, Math.min(75, height)));
      }
    };
    const stopDragging = () => {
      dragMode.current = null;
      setDragging(false);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopDragging);
    window.addEventListener("pointercancel", stopDragging);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopDragging);
      window.removeEventListener("pointercancel", stopDragging);
    };
  }, []);

  useEffect(() => {
    if (creating) {
      inputRef.current?.focus();
    }
  }, [creating]);

  const tree = useMemo(() => buildFileTree(files, folders), [files, folders]);
  const selectedFile = files.find((file) => file.path === selectedPath);
  const previewEntry = useMemo(() => {
    const htmlFiles = files.filter((file) => /\.(html?)$/i.test(file.path));
    return (
      htmlFiles.find((file) => /(^|\/)index\.html?$/i.test(file.path)) ??
      htmlFiles.find((file) => file.path === selectedPath) ??
      htmlFiles[0]
    );
  }, [files, selectedPath]);
  const previewOutput = useMemo(() => {
    if (!isPlaying || !previewEntry || typeof DOMParser === "undefined") return null;
    return createHtmlPreviewDocument(previewEntry, files);
  }, [files, isPlaying, previewEntry]);

  const startCreating = (kind: "file" | "folder") => {
    setCreating(kind);
    setNewName("");
    setCreationError("");
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newName.trim();
    if (
      !name ||
      name === "." ||
      name === ".." ||
      /[<>:"/\\|?*]/.test(name) ||
      /[. ]$/.test(name)
    ) {
      setCreationError("Enter a valid file or folder name.");
      return;
    }

    const path = [selectedFolder, name].filter(Boolean).join("/");
    const normalizedPath = path.toLowerCase();
    const fileExists = files.some((file) => file.path.toLowerCase() === normalizedPath);
    const folderExists = folders.some((folder) => folder.toLowerCase() === normalizedPath);
    if (fileExists || folderExists) {
      setCreationError("An item with that name already exists here.");
      return;
    }

    if (creating === "folder") {
      setFolders((current) => [...current, path]);
      setExpandedFolders((current) => new Set(current).add(path));
      setSelectedFolder(path);
    } else {
      setFiles((current) => [...current, { path, content: "" }]);
      setOpenTabs((current) => [...new Set([...current, path])]);
      setSelectedPath(path);
      if (projectId) {
        setDbSaveStatus("saving");
        try {
          await projectsApi.saveFile(projectId, path, "");
          setSaveError("");
          setDbSaveStatus("saved");
        } catch {
          setSaveError("Could not save new file to server.");
          setDbSaveStatus("idle");
          // Roll back the optimistically created file if the server rejects it.
          setFiles((current) => current.filter((file) => file.path !== path));
          setOpenTabs((current) => current.filter((tab) => tab !== path));
          if (selectedPath === path) {
            setSelectedPath("");
            setSelectedFolder("");
          }
        }
      }
    }
    setCreating(null);
    setNewName("");
    setCreationError("");
  };

  const updateFile = useCallback((path: string, content: string | undefined) => {
    if (content === undefined) return;
    setFiles((current) => current.map((file) => file.path === path ? { ...file, content } : file));
    if (!projectId) return;

    const existingTimer = pendingFileSavesRef.current.get(path);
    if (existingTimer) {
      window.clearTimeout(existingTimer);
    }
    setDbSaveStatus("saving");
    const timer = window.setTimeout(() => {
      pendingFileSavesRef.current.delete(path);
      void projectsApi
        .saveFile(projectId, path, content)
        .then(() => {
          setSaveError("");
          setDbSaveStatus("saved");
        })
        .catch(() => {
          setSaveError("Could not save file changes to server.");
          setDbSaveStatus("idle");
        });
    }, 600);
    pendingFileSavesRef.current.set(path, timer);
  }, [projectId]);

  const handleDeleteFile = async (path: string) => {
    const fileName = path.split("/").pop() ?? path;
    if (!window.confirm(`Delete "${fileName}"?`)) return;

    const wasSelected = selectedPath === path;
    setDbSaveStatus("saving");

    if (!projectId) {
      // Local-only workspace: remove from browser state.
      setFiles((current) => current.filter((file) => file.path !== path));
      setOpenTabs((current) => current.filter((tab) => tab !== path));
      if (wasSelected) {
        const remaining = files.filter((file) => file.path !== path);
        const nextPath = remaining[0]?.path ?? "";
        setSelectedPath(nextPath);
        const separator = nextPath.lastIndexOf("/");
        setSelectedFolder(separator === -1 ? "" : nextPath.slice(0, separator));
      }
      setDbSaveStatus("idle");
      return;
    }

    try {
      await projectsApi.deleteFile(projectId, path);
      setSaveError("");
      setDbSaveStatus("saved");
      setFiles((current) => current.filter((file) => file.path !== path));
      setOpenTabs((current) => current.filter((tab) => tab !== path));
      if (wasSelected) {
        const remaining = files.filter((file) => file.path !== path);
        const nextPath = remaining[0]?.path ?? "";
        if (nextPath) {
          setSelectedPath(nextPath);
          const separator = nextPath.lastIndexOf("/");
          setSelectedFolder(separator === -1 ? "" : nextPath.slice(0, separator));
        } else {
          setSelectedPath("");
          setSelectedFolder("");
        }
      }
    } catch {
      setSaveError("Could not delete file from server.");
      setDbSaveStatus("idle");
    }
  };

  useEffect(() => {
    if (!projectId) {
      setLoadedChatMessages([]);
      setActiveConversationId(null);
      return;
    }

    let cancelled = false;
    void chatApi
      .history(projectId)
      .then((data) => {
        if (cancelled) return;
        setLoadedChatMessages(
          data.messages.map((m) => ({ role: m.role, content: m.content }))
        );
        if (data.conversationId) {
          setActiveConversationId(data.conversationId);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadedChatMessages([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [projectId]);

  useEffect(() => {
    const timers = pendingFileSavesRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const selectFile = (path: string) => {
    setSelectedPath(path);
    const separator = path.lastIndexOf("/");
    setSelectedFolder(separator === -1 ? "" : path.slice(0, separator));
    setOpenTabs((current) => [...new Set([...current, path])]);
  };

  const closeTab = (path: string) => {
    const nextTabs = openTabs.filter((tab) => tab !== path);
    setOpenTabs(nextTabs);
    if (selectedPath === path) {
      const nextPath = nextTabs[nextTabs.length - 1] ?? "";
      setSelectedPath(nextPath);
      const separator = nextPath.lastIndexOf("/");
      setSelectedFolder(separator === -1 ? "" : nextPath.slice(0, separator));
    }
  };

  const beginDrag = (mode: "explorer" | "columns" | "rows") => (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragMode.current = mode;
    setDragging(true);
  };

  const applyImportedWorkspace = (
    workspace: StoredWorkspace,
    name: string,
    handle: FileSystemDirectoryHandle | null
  ) => {
    saveVersionRef.current += 1;
    setDirectoryHandle(handle);
    skipNextDirectorySync.current = handle !== null;
    setFolderSaveStatus("idle");
    setSaveError("");
    setWorkspaceName(name);
    setFiles(workspace.files);
    setFolders(workspace.folders);
    setIsPlaying(false);
    setSelectedFolder("");
    setExpandedFolders(new Set(workspace.folders));
    const firstFile = workspace.files[0]?.path ?? "";
    setSelectedPath(firstFile);
    setOpenTabs(firstFile ? [firstFile] : []);
    const separator = firstFile.lastIndexOf("/");
    setSelectedFolder(separator === -1 ? "" : firstFile.slice(0, separator));
    setStorageMessage(
      handle ? "Folder connected. Changes sync automatically." : ""
    );
  };

  const openFolderFromComputer = async () => {
    const pickerWindow = window as DirectoryPickerWindow;
    if (!window.isSecureContext || !pickerWindow.showDirectoryPicker) {
      const fileInput = directoryInputRef.current;
      if (!fileInput) return;
      fileInput.setAttribute("webkitdirectory", "");
      fileInput.click();
      return;
    }

    try {
      const handle = await pickerWindow.showDirectoryPicker({ mode: "readwrite" });
      const { workspace, skipped } = await readLocalDirectory(handle);
      applyImportedWorkspace(workspace, handle.name, handle);
      if (skipped > 0) {
        setStorageMessage(
          `${skipped} files were skipped because they were unsupported, protected, or over the import size limit.`
        );
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      console.error("Could not open the selected folder.", error);
      setStorageMessage("Could not open that folder. Check browser permissions and try again.");
    }
  };

  const importFolderFromComputer = async (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (selectedFiles.length === 0) return;

    try {
      const files: ProjectFile[] = [];
      const folders = new Set<string>();
      let skipped = 0;
      let totalSize = 0;
      let folderName = "Imported folder";
      for (const file of selectedFiles) {
        const segments = (file.webkitRelativePath || file.name).split("/").filter(Boolean);
        if (segments.length > 1) folderName = segments[0];
        const relativeSegments = segments.length > 1 ? segments.slice(1) : segments;
        if (
          relativeSegments
            .slice(0, -1)
            .some((segment) => IGNORED_DIRECTORY_NAMES.has(segment.toLowerCase()))
        ) {
          skipped += 1;
          continue;
        }
        if (
          !isEditableTextFile(file.name) ||
          file.size > MAX_IMPORTED_FILE_SIZE ||
          totalSize + file.size > MAX_IMPORTED_TOTAL_SIZE ||
          files.length >= MAX_IMPORTED_FILES
        ) {
          skipped += 1;
          continue;
        }
        const path = relativeSegments.join("/");
        if (!isSafeRelativePath(path)) {
          skipped += 1;
          continue;
        }
        const pathSeparator = path.lastIndexOf("/");
        let parentPath = pathSeparator === -1 ? "" : path.slice(0, pathSeparator);
        while (parentPath) {
          folders.add(parentPath);
          const separator = parentPath.lastIndexOf("/");
          parentPath = separator === -1 ? "" : parentPath.slice(0, separator);
        }
        files.push({ path, content: await file.text() });
        totalSize += file.size;
      }
      applyImportedWorkspace({ files, folders: [...folders] }, folderName, null);
      const skippedMessage = skipped > 0
        ? `${skipped} files were skipped because they were unsupported, protected, or over the import size limit. `
        : "";
      setStorageMessage(
        `${skippedMessage}Folder imported only; edits stay in this browser. Direct folder sync requires Chrome or Edge on HTTPS or localhost.`
      );
    } catch (error) {
      console.error("Could not import the selected folder.", error);
      setStorageMessage("Could not import that folder. Try selecting it again.");
    }
  };

  const showRightPanel = previewOpen || terminalOpen || chatOpen;
  const saveStatus = saveError
    ? "Save failed"
    : directoryHandle
      ? folderSaveStatus === "saved"
        ? "Saved to folder"
        : folderSaveStatus === "saving"
          ? "Saving to folder"
          : "Folder connected"
      : projectId
        ? dbSaveStatus === "saving"
          ? "Saving..."
          : dbSaveStatus === "saved"
            ? "Saved"
            : "Synced"
        : "Saved in browser";

  const runProject = () => {
    setPreviewOpen(true);
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (!previewEntry) {
      setIsPlaying(false);
      return;
    }
    setIsPlaying(true);
  };

  const handleChatSubmit = async (message: string) => {
    if (!message.trim()) {
      throw new Error("Please enter a message.");
    }

    const conversationId =
      activeConversationId ?? crypto.randomUUID();
    setActiveConversationId(conversationId);

    const userTurn = { role: "user" as const, content: message };
    setChatConversations((current) => ({
      ...current,
      [conversationId]: [
        ...(current[conversationId] ?? []),
        userTurn,
      ],
    }));

    const response = await chatApi.chat({
      projectId,
      prompt: message,
      modelId: selectedModel,
      conversationId,
    });
    onProjectUpdate?.(response.project);

    const assistantTurn = {
      role: "assistant" as const,
      content: response.explanation || "Files generated successfully.",
    };
    setChatConversations((current) => ({
      ...current,
      [conversationId]: [
        ...(current[conversationId] ?? []),
        assistantTurn,
      ],
    }));

    if (response.generatedFiles && response.generatedFiles.length > 0) {
      const newFiles = response.generatedFiles as ProjectFile[];
      setFiles((current) => {
        const fileMap = new Map(current.map((f) => [f.path, f]));
        for (const file of newFiles) {
          fileMap.set(file.path, file);
        }
        return Array.from(fileMap.values());
      });
    }

    return assistantTurn.content;
  };

  return (
    <div className="flex h-full w-full min-w-0 flex-col overflow-hidden bg-background text-foreground">
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-3 sm:px-4">
        <div
          className="min-w-0 flex-1 truncate text-xs text-muted-foreground"
          title={selectedPath || "No file open"}
        >
          {selectedPath || "No file open"}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <input
            ref={directoryInputRef}
            type="file"
            multiple
            className="hidden"
            aria-label="Choose a project folder from this computer"
            onChange={importFolderFromComputer}
          />
          <Button variant="outline" size="sm" onClick={openFolderFromComputer} className="h-7 gap-1.5 px-2 text-[10px] sm:text-xs">
            <FolderOpen className="size-3.5" />
            <span className="hidden sm:inline">Open folder</span>
          </Button>
          <Button variant="outline" size="sm" onClick={runProject} className="h-7 gap-1.5 px-2 text-[10px] sm:text-xs">
            {isPlaying ? <Square className="size-3.5" /> : <Play className="size-3.5" />}
            <span className="hidden sm:inline">{isPlaying ? "Stop" : "Run"}</span>
          </Button>
          <Button variant={previewOpen ? "secondary" : "ghost"} size="sm" className="h-7 gap-1 px-2 text-[10px] sm:text-xs" onClick={() => setPreviewOpen((open) => !open)} aria-pressed={previewOpen} aria-label={previewOpen ? "Hide preview" : "Show preview"}>
            <Eye className="size-3.5" />
            <span className="hidden lg:inline">Preview</span>
          </Button>
          <Button variant={terminalOpen ? "secondary" : "ghost"} size="sm" className="h-7 gap-1 px-2 text-[10px] sm:text-xs" onClick={() => setTerminalOpen((open) => !open)} aria-pressed={terminalOpen} aria-label={terminalOpen ? "Hide terminal" : "Show terminal"}>
            <TerminalIcon />
            <span className="hidden lg:inline">Terminal</span>
          </Button>
          <Button variant={chatOpen ? "secondary" : "ghost"} size="sm" className="h-7 gap-1 px-2 text-[10px] sm:text-xs" onClick={() => setChatOpen((open) => !open)} aria-pressed={chatOpen} aria-label={chatOpen ? "Hide agent chat" : "Open agent chat"}>
            <Bot className="size-3.5" />
            <span className="hidden lg:inline">Agent</span>
          </Button>
        </div>
      </header>

      <div ref={workspaceRef} className={cn("flex min-h-0 flex-1 overflow-hidden", dragging && "select-none")}>
        <aside className="flex min-h-0 shrink-0 flex-col border-r border-border bg-sidebar" style={{ width: explorerWidth }}>
          <div className="flex h-10 shrink-0 items-center justify-between px-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Explorer</span>
            <div className="flex items-center gap-0.5">
              <Button variant="ghost" size="icon" className="size-7" aria-label="Create file" title="New file" onClick={() => startCreating("file")}><FilePlus2 /></Button>
              <Button variant="ghost" size="icon" className="size-7" aria-label="Create folder" title="New folder" onClick={() => startCreating("folder")}><FolderPlus /></Button>
            </div>
          </div>
          <div className="border-y border-border px-3 py-2 text-[10px] font-semibold tracking-wide text-muted-foreground">
            {workspaceName.toUpperCase()} <span className="ml-1 font-normal">⌄</span>
          </div>
          {creating && (
            <form onSubmit={handleCreate} className="space-y-1 px-2 py-2">
              <div className="flex items-center gap-1.5">
                {creating === "folder" ? <Folder className="size-3.5 text-primary" /> : <FileCode2 className="size-3.5 text-primary" />}
                <input
                  ref={inputRef}
                  value={newName}
                  onChange={(event) => {
                    setNewName(event.target.value);
                    setCreationError("");
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setCreating(null);
                  }}
                  placeholder={creating === "folder" ? "Folder name" : "file.tsx"}
                  aria-label={creating === "folder" ? "New folder name" : "New file name"}
                  className="h-7 min-w-0 flex-1 rounded border border-primary bg-background px-2 text-xs outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              {creationError && <p className="text-[10px] text-muted-foreground">{creationError}</p>}
              <div className="flex justify-end gap-1">
                <Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-[10px]" onClick={() => setCreating(null)}>Cancel</Button>
                <Button type="submit" size="sm" className="h-6 px-2 text-[10px]">Create</Button>
              </div>
            </form>
          )}
          <div className="min-h-0 flex-1 overflow-auto py-1">
            {tree.length ? (
              <FileTree
                nodes={tree}
                expandedFolders={expandedFolders}
                selectedPath={selectedPath}
                onToggleFolder={(path) => {
                  setSelectedFolder(path);
                  setExpandedFolders((current) => {
                    const next = new Set(current);
                    if (next.has(path)) next.delete(path);
                    else next.add(path);
                    return next;
                  });
                }}
                onSelectFile={selectFile}
              />
            ) : (
              <p className="px-3 py-4 text-xs text-muted-foreground">No files yet. Create a file to begin.</p>
            )}
          </div>
          {(saveError || storageMessage) && (
            <p className="border-t border-border px-3 py-2 text-[10px] text-muted-foreground">
              {saveError || storageMessage}
            </p>
          )}
          <div className="border-t border-border px-3 py-2 text-[10px] text-muted-foreground">
            {files.length} files · {folders.length} folders
          </div>
        </aside>

        <div
          className={cn("panel-resize-handle", dragging && "panel-resize-handle--active")}
          role="separator"
          aria-label="Resize file explorer"
          aria-orientation="vertical"
          aria-valuemin={170}
          aria-valuemax={390}
          aria-valuenow={explorerWidth}
          tabIndex={0}
          onPointerDown={beginDrag("explorer")}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") setExplorerWidth((width) => Math.max(170, width - 12));
            if (event.key === "ArrowRight") setExplorerWidth((width) => Math.min(390, width + 12));
          }}
        />

        <div ref={mainPanelsRef} className="flex min-w-0 flex-1 overflow-hidden">
          <section
            className="flex min-w-0 flex-col overflow-hidden bg-background"
            style={{ flex: showRightPanel ? `${editorWidth} 1 0%` : "100 1 0%" }}
          >
            <div className="flex h-10 shrink-0 items-center gap-1 overflow-x-auto border-b border-border bg-card">
              {openTabs.map((tab) => (
                <div key={tab} className={cn("group flex h-full shrink-0 items-center gap-2 border-r border-border px-3 text-xs", tab === selectedPath ? "bg-background text-foreground" : "text-muted-foreground")}>
                  <button type="button" onClick={() => selectFile(tab)} className="max-w-40 truncate">{tab.split("/").pop()}</button>
                  <button type="button" onClick={() => closeTab(tab)} className="rounded p-0.5 opacity-60 hover:bg-accent hover:opacity-100" aria-label={`Close ${tab}`}><X className="size-3" /></button>
                </div>
              ))}
              <Button variant="ghost" size="icon" className="ml-1 size-7 shrink-0" aria-label="New file" onClick={() => startCreating("file")}><Plus /></Button>
            </div>
            {selectedFile ? (
              <div className="min-h-0 flex-1">
                <Editor
                  height="100%"
                  path={selectedFile.path}
                  language={getLanguage(selectedFile.path)}
                  value={selectedFile.content}
                  onChange={(value) => updateFile(selectedFile.path, value)}
                  beforeMount={defineEditorTheme}
                  theme={isDark ? "devsphere-slate-dark" : "devsphere-slate-light"}
                  options={{
                    automaticLayout: true,
                    minimap: { enabled: false },
                    fontFamily: "var(--font-geist-mono), monospace",
                    fontSize: 13,
                    lineHeight: 21,
                    wordWrap: "on",
                    scrollBeyondLastLine: false,
                    padding: { top: 16 },
                    renderLineHighlight: "gutter",
                  }}
                  className="h-full"
                />
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 text-center">
                <FileCode2 className="size-8 text-muted-foreground" />
                <p className="text-sm font-medium">No file open</p>
                <p className="text-xs text-muted-foreground">Create a file or choose one from the Explorer.</p>
              </div>
            )}
            <div className="flex h-7 shrink-0 items-center justify-between border-t border-border bg-card px-3 text-[10px] text-muted-foreground">
              <span className="truncate">{selectedPath || "No file selected"}</span>
              <span className="flex items-center gap-2"><Save className="size-3" /> {saveStatus}</span>
            </div>
          </section>

          {showRightPanel && (
            <>
              <div
                className={cn("panel-resize-handle", dragging && "panel-resize-handle--active")}
                role="separator"
                aria-label="Resize editor and preview"
                aria-orientation="vertical"
                aria-valuemin={25}
                aria-valuemax={75}
                aria-valuenow={editorWidth}
                tabIndex={0}
                onPointerDown={beginDrag("columns")}
                onKeyDown={(event) => {
                  if (event.key === "ArrowLeft") setEditorWidth((width) => Math.max(25, width - 2));
                  if (event.key === "ArrowRight") setEditorWidth((width) => Math.min(75, width + 2));
                }}
              />

              <section
                ref={rightPanelRef}
                className="flex min-w-0 flex-col overflow-hidden bg-background"
                style={{ flex: `${100 - editorWidth} 1 0%` }}
              >
                {previewOpen && (
                  <div
                    className="flex min-h-0 flex-col overflow-hidden"
                    style={{ height: terminalOpen || chatOpen ? `${previewHeight}%` : "100%" }}
                  >
                    <div className="flex h-9 shrink-0 items-center justify-between border-b border-border bg-card px-3">
                      <span className="text-xs font-medium text-muted-foreground">Preview</span>
                      <div className="flex items-center gap-2">
                        {previewOutput && previewOutput.blockedResources > 0 && (
                          <span className="text-[10px] text-muted-foreground">
                            Some linked resources were blocked
                          </span>
                        )}
                        <Badge variant="outline" className="text-[10px]">
                          {previewEntry ? (isPlaying ? "Running" : "Ready") : "No HTML"}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex min-h-0 flex-1 overflow-hidden bg-muted/40">
                      {previewEntry && /\.tsx?$|\.jsx?$/.test(previewEntry.path) ? (
                        <SandpackPreview
                          files={files}
                          activeFile={previewEntry.path}
                        />
                      ) : (
                        previewOutput ? (
                          <iframe
                            key={previewEntry.path}
                            title={`Preview of ${previewEntry.path}`}
                            srcDoc={previewOutput.html}
                            sandbox="allow-scripts"
                            className="h-full w-full border-0 bg-white"
                          />
                        ) : (
                          <div className="flex flex-1 items-center justify-center p-6 text-center">
                            <div className="max-w-xs space-y-2">
                              <div className="mx-auto flex size-10 items-center justify-center rounded-xl border border-border bg-card">
                                <Play className="size-4 text-primary" />
                              </div>
                              <p className="text-sm font-medium">
                                {previewEntry ? "Preview is ready" : "HTML preview only"}
                              </p>
                              <p className="text-xs leading-relaxed text-muted-foreground">
                                {previewEntry
                                  ? "Press Run to start this project in an isolated browser frame."
                                  : "Add an index.html file to preview this workspace. JSX and TypeScript projects need a local build tool."}
                              </p>
                            </div>
                          </div>
                        )
                      )}
                      {previewOutput && previewOutput.blockedResources > 0 && (
                        <p className="sr-only">
                          {previewOutput.blockedResources} linked resources were unavailable in the isolated preview.
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {previewOpen && (terminalOpen || chatOpen) && (
                  <div
                    className={cn("panel-row-resize-handle", dragging && "panel-row-resize-handle--active")}
                    role="separator"
                    aria-label="Resize preview and tools"
                    aria-orientation="horizontal"
                    aria-valuemin={25}
                    aria-valuemax={75}
                    aria-valuenow={previewHeight}
                    tabIndex={0}
                    onPointerDown={beginDrag("rows")}
                    onKeyDown={(event) => {
                      if (event.key === "ArrowUp") setPreviewHeight((height) => Math.max(25, height - 2));
                      if (event.key === "ArrowDown") setPreviewHeight((height) => Math.min(75, height + 2));
                    }}
                  />
                )}

                {(terminalOpen || chatOpen) && (
                  <div className="flex min-h-0 flex-1 overflow-hidden">
                    {terminalOpen && (
                      <div className={cn("flex min-w-0 flex-col overflow-hidden", chatOpen && "w-1/2 border-r border-border", !chatOpen && "w-full")}>
                        <Terminal
                          files={files}
                          folders={folders}
                          workspaceName={workspaceName}
                          onClose={() => setTerminalOpen(false)}
                        />
                      </div>
                    )}
                    {chatOpen && (
                      <div className={cn("flex min-w-0 flex-col overflow-hidden", terminalOpen && "w-1/2", !terminalOpen && "w-full")}>
                        <ChatAssistant
                          onClose={() => setChatOpen(false)}
                          onMessage={handleChatSubmit}
                          initialMessages={loadedChatMessages}
                          storageKey={projectId ? `devsphere_chat_messages_${projectId}` : "devsphere_chat_messages"}
                          selectedModel={selectedModel}
                          onModelChange={setSelectedModel}
                        />
                      </div>
                    )}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
