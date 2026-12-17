"""File parser for AI-generated <file path="..."> blocks.

Ported from the worker's TypeScript file-parser.ts. Extracts individual
source files from AI responses wrapped in XML-style <file> tags.

Handles:
- Empty files (valid — some files may be intentionally blank)
- Nested XML-like syntax inside JSX/TSX code
- Files with special characters in paths
- Responses with no <file> tags (just explanation text)
- Incomplete tags from truncated AI responses
- Markdown code fences accidentally placed inside <file> blocks
"""

import re
from typing import List

from app.models.project import ProjectFile

# Regex to match <file path="...">content</file> blocks.
FILE_TAG_REGEX = re.compile(
    r'<file\s+path="([^"]+)">\n?([\s\S]*?)\n?</file>',
    re.DOTALL,
)

# Regex to match opening <file path="..."> tags (for progress tracking)
FILE_OPEN_REGEX = re.compile(r'<file\s+path="([^"]+)">')

# Regex to match complete <file>...</file> blocks (for completion tracking)
FILE_COMPLETE_REGEX = re.compile(
    r'<file\s+path="([^"]+)">[\s\S]*?</file>',
    re.DOTALL,
)


def strip_markdown_fences(content: str) -> str:
    """Strip markdown code fences from file content if present.

    Removes the opening ```lang line (if first line) and closing ``` line
    (if last line). Uses a line-based approach for robustness.
    """
    lines = content.split("\n")

    # Strip opening fence if first line matches ```lang or ```
    if lines and re.match(r"^\s*```[a-zA-Z]*\s*$", lines[0]):
        lines.pop(0)

    # Strip trailing empty lines, then closing fence
    while lines and lines[-1].strip() == "":
        lines.pop()
    if lines and re.match(r"^\s*```\s*$", lines[-1]):
        lines.pop()

    return "\n".join(lines)


def parse_files_from_response(response: str) -> List[ProjectFile]:
    """Parse an AI response string to extract all file blocks.

    Returns a list of ProjectFile objects with path and content.
    If the AI response contains no <file> tags, returns an empty list.
    """
    files: List[ProjectFile] = []

    for match in FILE_TAG_REGEX.finditer(response):
        path = match.group(1).strip()
        content = match.group(2)

        # Strip markdown code fences that the AI sometimes adds inside <file> tags
        content = strip_markdown_fences(content)

        if is_valid_file_path(path):
            files.append(ProjectFile(path=path, content=content))

    return files


def is_valid_file_path(file_path: str) -> bool:
    """Validate a file path from an AI response.

    Prevents path traversal attacks and ensures paths are relative.
    """
    if not file_path or len(file_path) == 0:
        return False

    # Block absolute paths
    if file_path.startswith("/"):
        return False

    # Block directory traversal
    if ".." in file_path:
        return False

    # Block Windows-style paths
    if "\\" in file_path:
        return False

    # Block unreasonably long paths
    if len(file_path) > 256:
        return False

    return True


def merge_files(
    existing_files: List[ProjectFile],
    new_files: List[ProjectFile],
) -> List[ProjectFile]:
    """Merge newly generated files with existing project files.

    New files override existing ones at the same path.
    Existing files not in the new set are preserved (the AI only
    outputs files that changed — unchanged files stay as-is).
    """
    file_map: dict = {}
    for file in existing_files:
        file_map[file.path] = file

    for file in new_files:
        file_map[file.path] = file

    return sorted(file_map.values(), key=lambda f: f.path)


def extract_explanation(response: str) -> str:
    """Extract the explanation text from an AI response.

    Removes all <file> blocks and returns the remaining text — useful for
    displaying the AI's explanation in the chat panel without raw code.
    """
    text = FILE_TAG_REGEX.sub("", response)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()