/**
 * worker/src/lib/file-parser.ts
 *
 * Parses AI-generated <file path="..."> blocks from model responses.
 * Mirrors the frontend lib/file-parser.ts so the Worker can extract
 * and validate generated files independently.
 *
 * The AI is instructed (via system prompt) to emit file contents using
 * strict XML-style tags: <file path="src/App.tsx">...</file>
 */

const FILE_TAG_REGEX = /<file\s+path="([^"]+)">\n?([\s\S]*?)\n?<\/file>/g;

function stripMarkdownFences(content: string): string {
  const lines = content.split("\n");
  if (lines.length > 0 && /^\s*```[a-zA-Z]*\s*$/.test(lines[0])) {
    lines.shift();
  }
  while (lines.length > 0 && lines[lines.length - 1].trim() === "") {
    lines.pop();
  }
  if (lines.length > 0 && /^\s*```\s*$/.test(lines[lines.length - 1])) {
    lines.pop();
  }
  return lines.join("\n");
}

/**
 * Validates that a file path is safe (no traversal, no absolute paths).
 */
export function isValidFilePath(filePath: string): boolean {
  if (!filePath || filePath.length === 0) return false;
  if (filePath.startsWith("/")) return false;
  if (filePath.includes("..")) return false;
  if (filePath.includes("\\")) return false;
  if (filePath.length > 256) return false;
  return true;
}

/**
 * Parses all <file path="...">...</file> blocks from an AI response.
 * Returns an array of { path, content } objects.
 */
export function parseFilesFromResponse(response: string): Array<{ path: string; content: string }> {
  const files: Array<{ path: string; content: string }> = [];
  FILE_TAG_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = FILE_TAG_REGEX.exec(response)) !== null) {
    const path = match[1].trim();
    let content = match[2];
    content = stripMarkdownFences(content);
    if (isValidFilePath(path)) {
      files.push({ path, content });
    }
  }

  return files;
}

/**
 * Strips <file> tags from a response, leaving only the explanatory text.
 */
export function extractExplanation(response: string): string {
  return response
    .replace(FILE_TAG_REGEX, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
