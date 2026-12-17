/**
 * worker/src/routes/generation.ts
 *
 * AI Generation API for the DevSphere Worker.
 *
 * POST /api/generate
 *   Body: { projectId?, prompt, modelId? }
 *   Generates project files using the selected AI model via Vercel AI SDK,
 *   parses <file> blocks, validates paths, merges with existing files,
 *   creates an immutable version snapshot in KV/R2, and deducts credits.
 *
 * Requires: valid Clerk JWT, sufficient credits, project ownership.
 */

import { Hono } from "hono";
import { nanoid } from "nanoid";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createDeepSeek } from "@ai-sdk/deepseek";
import { streamText } from "ai";
import { type Env, type AppVariables } from "../types";
import { KV_KEYS } from "../api-types";
import {
  type Project,
  type ProjectFile,
  type Version,
} from "../types/project";
import { authMiddleware } from "../middleware/auth";
import { creditsMiddleware, deductCredits } from "../middleware/credits";
import { buildSystemPrompt } from "../ai/system-prompt";
import { parseFilesFromResponse } from "../lib/file-parser";

const generation = new Hono<{
  Bindings: Env;
  Variables: AppVariables & { credits: { remaining: number; plan: string } };
}>();

function resolveModelId(modelId: string): string {
  const MODEL_ID_MAP: Record<string, string> = {
    "claude-sonnet-4-5": "claude-sonnet-4-5-20250929",
    "claude-haiku-3-5": "claude-3-5-haiku-20241022",
    "gpt-4o": "gpt-4o",
    "gpt-4o-mini": "gpt-4o-mini",
    "gemini-2-flash": "gemini-2.0-flash-001",
    "gemini-2-pro": "gemini-2.0-pro",
    "deepseek-v3": "deepseek-chat",
    "deepseek-r1": "deepseek-reasoner",
  };
  return MODEL_ID_MAP[modelId] ?? modelId;
}

const MODEL_CREDIT_COSTS: Record<string, number> = {
  "claude-sonnet-4-5": 2,
  "claude-haiku-3-5": 1,
  "gpt-4o": 2,
  "gpt-4o-mini": 1,
  "gemini-2-flash": 1,
  "gemini-2-pro": 2,
  "deepseek-v3": 1,
  "deepseek-r1": 1,
};

function getProviderForModel(modelId: string): "anthropic" | "openai" | "google" | "deepseek" {
  const MODEL_PROVIDER_MAP: Record<string, "anthropic" | "openai" | "google" | "deepseek"> = {
    "claude-sonnet-4-5": "anthropic",
    "claude-haiku-3-5": "anthropic",
    "gpt-4o": "openai",
    "gpt-4o-mini": "openai",
    "gemini-2-flash": "google",
    "gemini-2-pro": "google",
    "deepseek-v3": "deepseek",
    "deepseek-r1": "deepseek",
  };
  const provider = MODEL_PROVIDER_MAP[modelId];
  if (!provider) {
    throw new Error(`Unsupported model: ${modelId}`);
  }
  return provider;
}

function getProvider(env: Env, provider: "anthropic" | "openai" | "google" | "deepseek") {
  switch (provider) {
    case "anthropic":
      return createAnthropic({ apiKey: env.ANTHROPIC_API_KEY });
    case "openai":
      return createOpenAI({ apiKey: env.OPENAI_API_KEY });
    case "google":
      return createGoogleGenerativeAI({ apiKey: env.GOOGLE_AI_API_KEY });
    case "deepseek":
      return createDeepSeek({ apiKey: env.DEEPSEEK_API_KEY });
  }
}

/**
 * POST /api/generate — generate project files with AI
 */
generation.post("/", authMiddleware, creditsMiddleware, async (c) => {
  const userId = c.get("userId");
  const credits = c.get("credits");
  const env = c.env as unknown as Env;

  const body = await c.req.json<{
    projectId?: string;
    prompt: string;
    modelId?: string;
  }>();

  if (!body.prompt || !body.prompt.trim()) {
    return c.json({ error: "Prompt is required" }, 400);
  }

  const modelId = body.modelId || "gpt-4o-mini";
  const creditCost = MODEL_CREDIT_COSTS[modelId];
  if (!creditCost) {
    return c.json({ error: `Unsupported model: ${modelId}` }, 400);
  }

  // Check credits before generation
  if (
    credits.remaining < creditCost &&
    !(credits.plan === "pro" && credits.remaining < 0)
  ) {
    return c.json(
      {
        error: `Insufficient credits. Required: ${creditCost}, available: ${credits.remaining}`,
      },
      402
    );
  }

  let project: Project | null = null;
  let existingFiles: ProjectFile[] = [];

  if (body.projectId) {
    const stored = await env.METADATA.get(KV_KEYS.project(body.projectId));
    if (!stored) {
      return c.json({ error: "Project not found" }, 404);
    }
    project = JSON.parse(stored) as Project;
    if (project.userId !== userId) {
      return c.json({ error: "Forbidden" }, 403);
    }

    const latestVersion = project.currentVersion;
    const versionFilesStored = await env.METADATA.get(
      KV_KEYS.versionFiles(project.id, latestVersion)
    );
    if (versionFilesStored) {
      existingFiles = JSON.parse(versionFilesStored) as ProjectFile[];
    }
  }

  const systemPrompt = buildSystemPrompt(existingFiles);

  const provider = getProvider(env, getProviderForModel(modelId));
  const resolvedModelId = resolveModelId(modelId);

  let fullResponse = "";
  try {
    const result = streamText({
      model: provider.chat(resolvedModelId as any),
      system: systemPrompt,
      prompt: body.prompt,
      temperature: 0.7,
    });

    for await (const chunk of result.textStream) {
      fullResponse += chunk;
    }
  } catch (err) {
    console.error("AI generation error:", err);
    return c.json({ error: "AI generation failed" }, 500);
  }

  const generatedFiles = parseFilesFromResponse(fullResponse);

  if (generatedFiles.length === 0) {
    return c.json({ error: "No valid files were generated" }, 500);
  }

  const fileMap = new Map<string, ProjectFile>();
  for (const file of existingFiles) {
    fileMap.set(file.path, file);
  }
  for (const file of generatedFiles) {
    fileMap.set(file.path, file);
  }
  const mergedFiles = Array.from(fileMap.values()).sort((a, b) =>
    a.path.localeCompare(b.path)
  );

  const changedFiles = generatedFiles.map((f) => f.path);
  const versionNumber = project ? project.currentVersion + 1 : 0;

  const now = new Date().toISOString();
  const version: Version = {
    versionNumber,
    prompt: body.prompt,
    model: modelId,
    files: mergedFiles,
    changedFiles,
    type: "ai",
    createdAt: now,
    fileCount: mergedFiles.length,
  };

  const versionMetaKey = KV_KEYS.versionMeta(
    body.projectId || "new",
    versionNumber
  );
  await env.METADATA.put(versionMetaKey, JSON.stringify(version));

  const r2Key = `${body.projectId || "new"}/v${versionNumber}/files.json`;
  await env.FILES.put(r2Key, JSON.stringify(mergedFiles));

  let finalProject: Project;
  if (project) {
    finalProject = {
      ...project,
      currentVersion: versionNumber,
      model: modelId,
      updatedAt: now,
    };
    await env.METADATA.put(KV_KEYS.project(finalProject.id), JSON.stringify(finalProject));
  } else {
    finalProject = {
      id: nanoid(),
      userId,
      name: "Untitled Project",
      model: modelId,
      currentVersion: versionNumber,
      createdAt: now,
      updatedAt: now,
    };
    await env.METADATA.put(KV_KEYS.project(finalProject.id), JSON.stringify(finalProject));
  }

  const listKey = KV_KEYS.userProjects(userId);
  const listStored = await env.METADATA.get(listKey);
  const list: Project[] = listStored ? JSON.parse(listStored) : [];
  const projectIndex = list.findIndex((entry) => entry.id === finalProject.id);
  if (projectIndex === -1) {
    list.push(finalProject);
  } else {
    list[projectIndex] = finalProject;
  }
  await env.METADATA.put(listKey, JSON.stringify(list));

  let updatedCredits = credits;
  try {
    updatedCredits = await deductCredits(env, userId, creditCost);
  } catch (err) {
    console.error("Credit deduction failed:", err);
  }

  return c.json({
    project: finalProject,
    version,
    generatedFiles,
    changedFiles,
    credits: updatedCredits,
    explanation: fullResponse.replace(/<file[\s\S]*?<\/file>/g, "").trim(),
  });
});

export default generation;
