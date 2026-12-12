import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const MAX_CONTENT_CHARS = 4000;
const ANCHOR_FILES = ["PROJECT.md", "PRODUCT.md"];

function candidateDirs(payload) {
  if (!payload || typeof payload !== "object") return [];
  const raw = [payload.cwd, ...(Array.isArray(payload.workspacePaths) ? payload.workspacePaths : [])];
  const unique = new Set();
  for (const item of raw) {
    if (typeof item === "string" && item.trim()) {
      unique.add(path.resolve(item.trim()));
    }
  }
  return [...unique];
}

function readProjectAnchor(dirs) {
  for (const dir of dirs) {
    for (const fileName of ANCHOR_FILES) {
      const file = path.join(dir, fileName);
      try {
        if (!fs.statSync(file).isFile()) continue;
        const content = fs.readFileSync(file, "utf8").trim();
        if (!content) continue;
        return {
          fileName,
          content: content.length > MAX_CONTENT_CHARS
            ? `${content.slice(0, MAX_CONTENT_CHARS)}\n...(truncated)`
            : content
        };
      } catch {
        // Missing or unreadable files fail open so SessionStart never blocks a session.
      }
    }
  }
  return null;
}

/**
 * Build the SessionStart hook response from a host payload.
 * Never falls back to process.cwd() because Antigravity runs hooks inside the plugin folder.
 */
export function evaluateSessionStart(payload) {
  const anchor = readProjectAnchor(candidateDirs(payload));
  if (!anchor) return {};
  const header = anchor.fileName === "PROJECT.md"
    ? "Matrix project anchor detected (PROJECT.md). Respect its scope, non-goals, module map, past decisions, and verification commands before proposing changes or editing code."
    : "Matrix legacy project boundary detected (PRODUCT.md). Respect its scope and explicit non-goals before proposing changes or editing code (upgrade to PROJECT.md when using $matrix).";
  return {
    injectSteps: [
      {
        systemMessage: {
          systemMessage: `${header}\n\n${anchor.content}`
        }
      }
    ]
  };
}

function isEntrypoint() {
  if (!process.argv[1]) return false;
  try {
    return pathToFileURL(fs.realpathSync(process.argv[1])).href === import.meta.url;
  } catch {
    return pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
  }
}

async function runCli() {
  try {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString("utf8").trim();
    const payload = raw ? JSON.parse(raw) : null;
    process.stdout.write(`${JSON.stringify(evaluateSessionStart(payload))}\n`);
  } catch {
    process.stdout.write("{}\n");
  }
}

if (isEntrypoint()) {
  runCli();
}
