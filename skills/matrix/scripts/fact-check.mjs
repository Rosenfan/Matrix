#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DEFAULT_TIMEOUT_MS = 120_000;
const MAX_OUTPUT_CHARS = 1500;
const TEST_FILE_RE = /(?:^|[\\/])(?:test|tests|__tests__|spec|specs)[\\/]|(?:\.test|\.spec|_test)\.[^.]+$/i;
const VERIFY_HEADING_RE = /^#{1,3}\s+.*(?:真实运行验法|运行验法|验法|verification|verify\b)/i;
const LABELED_CMD_RE = /^\s*(?:[-*]\s*)?(?:verify|verification|验法命令|验法|运行验法)\s*[:：]\s*`([^`]+)`\s*$/i;
const BULLET_CMD_RE = /^\s*[-*]\s*`([^`]+)`\s*$/;

const TEST_CASE_RE = /\b(?:test|it)\s*\(/g;
const ASSERT_RE = /\b(?:assert(?:\.[a-zA-Z0-9_]+)?|expect)\s*\(/g;
const SKIP_PATTERNS = [
  /^\s*(?:await\s+)?(?:test|it|describe)\.(?:skip|todo|only)\b/,
  /^\s*(?:await\s+)?(?:xtest|xit|xdescribe)\s*\(/,
  /^\s*(?:await\s+)?(?:test|it|describe)\s*\([^)]*\{\s*skip\s*:\s*true\b/,
  /^\s*(?:\/\/|#|\/\*)\s*(?:test|it|describe|assert(?:\.[a-zA-Z0-9_]+)?|expect)\s*\(/
];
const EMPTY_TEST_RUN_RE = /(?:(?:^|[\s:(])0\s+tests?\b|\btests\s+0\b|\bno\s+tests?\s+(?:found|ran|executed)\b)/i;

function gitExec(cwd, args) {
  return spawnSync("git", ["-c", "core.quotepath=false", ...args], {
    cwd,
    encoding: "utf8",
    windowsHide: true
  });
}

function unquoteGitPath(raw) {
  const trimmed = raw.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  return trimmed;
}

/**
 * Extract verification commands from PROJECT.md (or PRODUCT.md fallback).
 * Supports labeled lines (`- Verify: \`cmd\`` / `- 验法命令: \`cmd\``),
 * fenced code blocks, or bulleted inline commands under the Verification heading.
 */
export function parseVerifyCommands(markdown) {
  if (!markdown || typeof markdown !== "string") return [];
  const lines = markdown.split(/\r?\n/);
  let inSection = false;
  let sectionLevel = 0;
  let inFence = false;
  const labeled = [];
  const fallback = [];

  for (const line of lines) {
    const headingMatch = line.match(/^(#{1,6})\s+/);
    if (!inFence && headingMatch) {
      const level = headingMatch[1].length;
      if (inSection && level <= sectionLevel) {
        inSection = false;
      }
      if (!inSection && VERIFY_HEADING_RE.test(line)) {
        inSection = true;
        sectionLevel = level;
      }
      continue;
    }

    if (!inSection) continue;

    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }

    if (inFence) {
      const cmd = line.trim();
      if (cmd && !cmd.startsWith("#")) fallback.push(cmd);
      continue;
    }

    const labeledMatch = line.match(LABELED_CMD_RE);
    if (labeledMatch) {
      const cmd = labeledMatch[1].trim();
      if (cmd) labeled.push(cmd);
      continue;
    }

    const bulletMatch = line.match(BULLET_CMD_RE);
    if (bulletMatch) {
      const cmd = bulletMatch[1].trim();
      if (cmd) fallback.push(cmd);
    }
  }

  const chosen = labeled.length > 0 ? labeled : fallback;
  return [...new Set(chosen)];
}

function readAnchorFile(cwd) {
  for (const name of ["PROJECT.md", "PRODUCT.md"]) {
    const filePath = path.join(cwd, name);
    try {
      if (fs.statSync(filePath).isFile()) {
        return { name, content: fs.readFileSync(filePath, "utf8") };
      }
    } catch {
      // Ignore missing or unreadable anchor files.
    }
  }
  return null;
}

function collectGitChanges(cwd) {
  const probe = gitExec(cwd, ["rev-parse", "--is-inside-work-tree"]);
  if (probe.status !== 0 || probe.stdout.trim() !== "true") {
    return {
      isRepo: false,
      hasHead: false,
      added: [],
      modified: [],
      deleted: [],
      untracked: [],
      diffText: "",
      note: "Not a Git repository (degraded mode: file-change and diff-weakening checks skipped)."
    };
  }

  const headCheck = gitExec(cwd, ["rev-parse", "--verify", "HEAD"]);
  const hasHead = headCheck.status === 0;

  const statusRes = gitExec(cwd, ["status", "--porcelain=v1", "-uall"]);
  const added = new Set();
  const modified = new Set();
  const deleted = new Set();
  const untracked = new Set();

  if (statusRes.status === 0 && statusRes.stdout) {
    for (const rawLine of statusRes.stdout.split(/\r?\n/)) {
      if (!rawLine || rawLine.length < 4) continue;
      const xy = rawLine.slice(0, 2);
      const rest = rawLine.slice(3);
      const filePart = rest.includes(" -> ") ? rest.split(" -> ").pop() : rest;
      const filePath = unquoteGitPath(filePart);
      if (!filePath) continue;

      if (xy === "??") {
        added.add(filePath);
        untracked.add(filePath);
      } else if (xy.includes("D")) {
        deleted.add(filePath);
      } else if (xy.includes("A")) {
        added.add(filePath);
      } else {
        modified.add(filePath);
      }
    }
  }

  let diffText = "";
  if (hasHead) {
    const diffRes = gitExec(cwd, ["diff", "HEAD", "--unified=0"]);
    if (diffRes.status === 0) diffText = diffRes.stdout || "";
  } else {
    const stagedRes = gitExec(cwd, ["diff", "--cached", "--unified=0"]);
    const unstagedRes = gitExec(cwd, ["diff", "--unified=0"]);
    diffText = [stagedRes.stdout || "", unstagedRes.stdout || ""].filter(Boolean).join("\n");
  }

  return {
    isRepo: true,
    hasHead,
    added: [...added].sort(),
    modified: [...modified].sort(),
    deleted: [...deleted].sort(),
    untracked: [...untracked].sort(),
    diffText,
    note: hasHead ? null : "Git repository has no commits yet (scanned staged, unstaged, and untracked changes)."
  };
}

/**
 * Scan unified diff text (plus deleted/untracked test files) for common test-weakening shortcuts.
 */
export function scanTestWeakening({ diffText = "", deletedFiles = [], untrackedFiles = [], cwd = null } = {}) {
  const findings = [];
  const fileStats = new Map();

  let currentFile = null;
  for (const line of diffText.split(/\r?\n/)) {
    if (line.startsWith("diff --git ")) {
      const match = line.match(/^diff --git a\/(.+?) b\/(.+)$/);
      currentFile = match ? unquoteGitPath(match[2]) : null;
      continue;
    }
    if (line.startsWith("+++ b/")) {
      currentFile = unquoteGitPath(line.slice(6));
      continue;
    }
    if (!currentFile || !TEST_FILE_RE.test(currentFile)) continue;

    if (!fileStats.has(currentFile)) {
      fileStats.set(currentFile, {
        removedTests: 0,
        addedTests: 0,
        removedAsserts: 0,
        addedAsserts: 0
      });
    }
    const stats = fileStats.get(currentFile);

    if (line.startsWith("-") && !line.startsWith("---")) {
      const code = line.slice(1);
      stats.removedTests += (code.match(TEST_CASE_RE) || []).length;
      stats.removedAsserts += (code.match(ASSERT_RE) || []).length;
    } else if (line.startsWith("+") && !line.startsWith("+++")) {
      const code = line.slice(1);
      stats.addedTests += (code.match(TEST_CASE_RE) || []).length;
      stats.addedAsserts += (code.match(ASSERT_RE) || []).length;

      for (const pattern of SKIP_PATTERNS) {
        if (pattern.test(code)) {
          findings.push({
            type: "SKIPPED_OR_COMMENTED_TEST",
            file: currentFile,
            detail: code.trim().slice(0, 120)
          });
          break;
        }
      }
    }
  }

  for (const [file, stats] of fileStats.entries()) {
    if (stats.removedTests > stats.addedTests) {
      findings.push({
        type: "REMOVED_TESTS",
        file,
        detail: `Removed ${stats.removedTests} test case(s), added ${stats.addedTests}.`
      });
    }
    if (stats.removedAsserts > stats.addedAsserts) {
      findings.push({
        type: "REMOVED_ASSERTIONS",
        file,
        detail: `Removed ${stats.removedAsserts} assertion(s), added ${stats.addedAsserts}.`
      });
    }
  }

  for (const file of deletedFiles) {
    if (TEST_FILE_RE.test(file)) {
      findings.push({
        type: "DELETED_TEST_FILE",
        file,
        detail: "Existing test file was deleted."
      });
    }
  }

  if (cwd) {
    for (const file of untrackedFiles) {
      if (!TEST_FILE_RE.test(file)) continue;
      try {
        const content = fs.readFileSync(path.join(cwd, file), "utf8");
        for (const line of content.split(/\r?\n/)) {
          if (SKIP_PATTERNS.some((pattern) => pattern.test(line))) {
            findings.push({
              type: "SKIPPED_OR_COMMENTED_TEST",
              file,
              detail: line.trim().slice(0, 120)
            });
            break;
          }
        }
      } catch {
        // Ignore unreadable untracked files.
      }
    }
  }

  return findings;
}

function tailText(text) {
  const cleaned = text.trim();
  if (cleaned.length <= MAX_OUTPUT_CHARS) return cleaned;
  return `...(truncated)\n${cleaned.slice(-MAX_OUTPUT_CHARS)}`;
}

function runVerifyCommands(cwd, commands, timeoutMs) {
  if (!commands.length) {
    return {
      status: "NOT_CONFIGURED",
      ranAt: null,
      results: [],
      note: "No verification command configured in PROJECT.md and no --cmd provided."
    };
  }

  const results = [];
  let allPassed = true;
  let hasEmptyRunWarning = false;

  for (const command of commands) {
    const start = Date.now();
    const res = spawnSync(command, {
      cwd,
      shell: true,
      encoding: "utf8",
      timeout: timeoutMs,
      windowsHide: true
    });
    const durationMs = Date.now() - start;
    const combined = [res.stdout || "", res.stderr || ""].filter(Boolean).join("\n");
    const timedOut = Boolean(res.error && res.error.code === "ETIMEDOUT");
    const exitCode = typeof res.status === "number" ? res.status : 1;
    const passed = !timedOut && exitCode === 0;
    const emptyTestRun = passed && EMPTY_TEST_RUN_RE.test(combined);

    if (!passed) allPassed = false;
    if (emptyTestRun) hasEmptyRunWarning = true;

    results.push({
      command,
      exitCode,
      passed,
      timedOut,
      emptyTestRun,
      durationMs,
      outputTail: tailText(combined)
    });
  }

  return {
    status: !allPassed ? "FAIL" : hasEmptyRunWarning ? "WARN_EMPTY_TESTS" : "PASS",
    ranAt: Date.now(),
    results,
    note: hasEmptyRunWarning
      ? "Verification exited 0, but output looks like 0 tests were executed."
      : null
  };
}

function latestFileMtimeMs(cwd, files) {
  let latest = 0;
  for (const rel of files) {
    try {
      const stat = fs.statSync(path.join(cwd, rel));
      if (stat.mtimeMs > latest) latest = stat.mtimeMs;
    } catch {
      // Ignore deleted or inaccessible files.
    }
  }
  return latest;
}

/**
 * Run a deterministic, read-only fact check against a target project directory.
 */
export function runFactCheck({ cwd = process.cwd(), commands = [], timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const resolvedCwd = path.resolve(cwd);
  if (!fs.existsSync(resolvedCwd) || !fs.statSync(resolvedCwd).isDirectory()) {
    throw new Error(`Target directory does not exist: ${resolvedCwd}`);
  }

  const anchor = readAnchorFile(resolvedCwd);
  const effectiveCommands = commands.length > 0
    ? commands
    : (anchor ? parseVerifyCommands(anchor.content) : []);
  const verifySource = commands.length > 0
    ? "cli"
    : (effectiveCommands.length > 0 ? anchor.name : "none");

  const git = collectGitChanges(resolvedCwd);
  const testWeakening = git.isRepo
    ? scanTestWeakening({
        diffText: git.diffText,
        deletedFiles: git.deleted,
        untrackedFiles: git.untracked,
        cwd: resolvedCwd
      })
    : [];

  const verify = runVerifyCommands(resolvedCwd, effectiveCommands, timeoutMs);
  const changedExisting = [...new Set([...git.added, ...git.modified])];
  const latestMtime = git.isRepo ? latestFileMtimeMs(resolvedCwd, changedExisting) : 0;
  const freshAfterEdits = verify.ranAt ? latestMtime <= verify.ranAt + 50 : null;

  let verdict = "PASS";
  if (verify.status === "FAIL" || testWeakening.length > 0) {
    verdict = "FAIL";
  } else if (verify.status === "NOT_CONFIGURED" || verify.status === "WARN_EMPTY_TESTS" || !git.isRepo) {
    verdict = "WARN";
  }

  return {
    verdict,
    cwd: resolvedCwd,
    anchorFile: anchor ? anchor.name : null,
    git: {
      isRepo: git.isRepo,
      hasHead: git.hasHead,
      added: git.added,
      modified: git.modified,
      deleted: git.deleted,
      untracked: git.untracked,
      totalChanged: git.added.length + git.modified.length + git.deleted.length,
      note: git.note
    },
    testWeakening,
    verify: {
      ...verify,
      source: verifySource,
      freshAfterEdits
    }
  };
}

export function formatFactReport(report) {
  const lines = [
    `Matrix Fact Check: ${report.verdict}`,
    `Project: ${report.cwd}`,
    `Anchor: ${report.anchorFile ?? "none"}`
  ];

  if (!report.git.isRepo) {
    lines.push(`Git: degraded (${report.git.note})`);
  } else {
    lines.push(
      `Files changed (${report.git.totalChanged}): +${report.git.added.length} added, ~${report.git.modified.length} modified, -${report.git.deleted.length} deleted`
    );
    if (report.git.note) lines.push(`Git note: ${report.git.note}`);
    if (report.git.added.length) lines.push(`  Added: ${report.git.added.join(", ")}`);
    if (report.git.modified.length) lines.push(`  Modified: ${report.git.modified.join(", ")}`);
    if (report.git.deleted.length) lines.push(`  Deleted: ${report.git.deleted.join(", ")}`);
  }

  if (report.testWeakening.length === 0) {
    lines.push("Test weakening: none detected");
  } else {
    lines.push(`Test weakening: ${report.testWeakening.length} issue(s) detected`);
    for (const item of report.testWeakening) {
      lines.push(`  - [${item.type}] ${item.file}: ${item.detail}`);
    }
  }

  if (report.verify.status === "NOT_CONFIGURED") {
    lines.push("Verification: NOT_CONFIGURED (no verify command found in PROJECT.md and no --cmd passed)");
  } else {
    lines.push(`Verification: ${report.verify.status} (source: ${report.verify.source}, freshAfterEdits: ${report.verify.freshAfterEdits})`);
    for (const item of report.verify.results) {
      const flag = item.passed ? (item.emptyTestRun ? "WARN_EMPTY" : "OK") : "FAIL";
      lines.push(`  - [${flag}] \`${item.command}\` (exit ${item.exitCode}, ${item.durationMs}ms)`);
      if (!item.passed && item.outputTail) {
        lines.push(`    ${item.outputTail.split(/\r?\n/).slice(-3).join(" | ")}`);
      }
    }
    if (report.verify.note) lines.push(`  Note: ${report.verify.note}`);
  }

  return lines.join("\n");
}

function parseCliArgs(argv) {
  const options = { cwd: process.cwd(), commands: [], json: false, timeoutMs: DEFAULT_TIMEOUT_MS, help: false };
  const tokens = [...argv];

  const readVal = (flag, inline) => {
    const val = inline !== undefined ? inline : tokens.shift();
    if (!val || val.startsWith("-")) throw new Error(`Option ${flag} requires a value.`);
    return val;
  };

  while (tokens.length > 0) {
    const raw = tokens.shift();
    const eq = raw.indexOf("=");
    const flag = eq > 0 ? raw.slice(0, eq) : raw;
    const inline = eq > 0 ? raw.slice(eq + 1) : undefined;

    if (flag === "-h" || flag === "--help") options.help = true;
    else if (flag === "--json") options.json = true;
    else if (flag === "--cwd") options.cwd = readVal(flag, inline);
    else if (flag === "--cmd") options.commands.push(readVal(flag, inline));
    else if (flag === "--timeout") {
      const ms = Number(readVal(flag, inline));
      if (!Number.isFinite(ms) || ms <= 0) throw new Error("--timeout must be a positive number of milliseconds.");
      options.timeoutMs = ms;
    } else {
      throw new Error(`Unknown option: ${flag}`);
    }
  }
  return options;
}

function isEntrypoint() {
  if (!process.argv[1]) return false;
  try {
    return pathToFileURL(fs.realpathSync(process.argv[1])).href === import.meta.url;
  } catch {
    return pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
  }
}

if (isEntrypoint()) {
  try {
    const options = parseCliArgs(process.argv.slice(2));
    if (options.help) {
      console.log("Usage: node fact-check.mjs [--cwd <project-dir>] [--cmd <verify-command>] [--timeout <ms>] [--json]");
      process.exit(0);
    }
    const report = runFactCheck(options);
    console.log(options.json ? JSON.stringify(report, null, 2) : formatFactReport(report));
    if (report.verdict === "FAIL") process.exitCode = 1;
  } catch (error) {
    console.error(`fact-check error: ${error.message}`);
    process.exitCode = 2;
  }
}
