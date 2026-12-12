import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const MATRIX_SKILLS = Object.freeze(["matrix"]);
export const RETIRED_V04_SKILLS = Object.freeze(["matrix-init", "matrix-prune"]);
export const RETIRED_SKILLS = Object.freeze([
  ...RETIRED_V04_SKILLS,
  "matrix-open", "matrix-design", "matrix-build", "matrix-verify",
  "matrix-archive", "matrix-hotfix", "matrix-tweak", "matrix-status",
  "matrix-claude", "matrix-handoff"
]);
export const LANGUAGES = Object.freeze(["en", "zh-CN"]);
export const SCOPES = Object.freeze(["project", "global"]);
export const TARGETS = Object.freeze({
  agents: { id: "agents", name: "Agent Skills (.agents/skills)", segments: [".agents", "skills"] },
  claude: { id: "claude", name: "Claude Code (.claude/skills)", segments: [".claude", "skills"] },
  zcode: { id: "zcode", name: "ZCode (.zcode/skills)", segments: [".zcode", "skills"] }
});

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SHARED_SCRIPTS_DIR = path.join(PACKAGE_ROOT, "skills", "matrix", "scripts");

function pathExists(targetPath) {
  try {
    fs.lstatSync(targetPath);
    return true;
  } catch {
    return false;
  }
}

function fail(code, message, extra = {}) {
  return { ok: false, code, message, ...extra };
}

function validateInputs({ target, scope, language, checkLanguage = true } = {}) {
  if (!Object.hasOwn(TARGETS, target)) {
    return fail("INVALID_INTENT", `Unknown target "${target}". Use: ${Object.keys(TARGETS).join(", ")}.`);
  }
  if (!SCOPES.includes(scope)) {
    return fail("INVALID_INTENT", `Unknown scope "${scope}". Use: ${SCOPES.join(", ")}.`);
  }
  if (checkLanguage && !LANGUAGES.includes(language)) {
    return fail("INVALID_INTENT", `Unsupported language "${language}". Use: ${LANGUAGES.join(", ")}.`);
  }
  return null;
}

export function sourceSkillsDir(language = "en") {
  if (!LANGUAGES.includes(language)) {
    throw new Error(`Unsupported language "${language}". Use: ${LANGUAGES.join(", ")}.`);
  }
  const dir = language === "zh-CN"
    ? path.join(PACKAGE_ROOT, "locales", "zh-CN", "skills")
    : path.join(PACKAGE_ROOT, "skills");
  for (const skill of MATRIX_SKILLS) {
    if (!fs.existsSync(path.join(dir, skill, "SKILL.md"))) {
      throw new Error(`Matrix package is incomplete: missing ${language} skill "${skill}".`);
    }
  }
  if (!fs.existsSync(path.join(SHARED_SCRIPTS_DIR, "fact-check.mjs"))) {
    throw new Error("Matrix package is incomplete: missing skills/matrix/scripts/fact-check.mjs.");
  }
  return dir;
}

export function targetSkillsDir({ target = "agents", scope = "project", cwd = process.cwd(), home = os.homedir() } = {}) {
  const invalid = validateInputs({ target, scope, checkLanguage: false });
  if (invalid) throw new Error(invalid.message);
  const base = scope === "global" ? path.resolve(home) : path.resolve(cwd);
  return path.join(base, ...TARGETS[target].segments);
}

/**
 * Copy the unified Matrix v0.5 skill (plus scripts/fact-check.mjs) into a target
 * skill directory without creating `.matrix/` or touching unrelated user skills.
 * When `force` is true, also removes leftover retired v0.4 skill directories.
 */
export function installSkills({
  target = "agents",
  scope = "project",
  language = "en",
  cwd = process.cwd(),
  home = os.homedir(),
  force = false,
  dryRun = false
} = {}) {
  const invalid = validateInputs({ target, scope, language });
  if (invalid) return invalid;

  const resolvedCwd = path.resolve(cwd);
  if (scope === "project" && (!fs.existsSync(resolvedCwd) || !fs.statSync(resolvedCwd).isDirectory())) {
    return fail("INVALID_DIRECTORY", `Not a directory: ${resolvedCwd}`);
  }

  const srcDir = sourceSkillsDir(language);
  const destination = targetSkillsDir({ target, scope, cwd: resolvedCwd, home });
  const existing = MATRIX_SKILLS.filter((skill) => pathExists(path.join(destination, skill)));
  const retiredV04Present = RETIRED_V04_SKILLS.filter((skill) => pathExists(path.join(destination, skill)));
  const retiredPresent = RETIRED_SKILLS.filter((skill) => pathExists(path.join(destination, skill)));

  if (existing.length > 0 && !force) {
    return fail(
      "ALREADY_EXISTS",
      `Existing Matrix skills found in ${destination}: ${existing.join(", ")}. Re-run with --force to replace them.`,
      { destination, target, scope, language, existing, retiredPresent }
    );
  }

  const cleanedRetired = force ? [...retiredV04Present] : [];
  const remainingRetired = force
    ? retiredPresent.filter((skill) => !RETIRED_V04_SKILLS.includes(skill))
    : retiredPresent;

  if (!dryRun) {
    fs.mkdirSync(destination, { recursive: true });
    for (const skill of MATRIX_SKILLS) {
      const dst = path.join(destination, skill);
      if (pathExists(dst)) fs.rmSync(dst, { recursive: true, force: true });
      fs.cpSync(path.join(srcDir, skill), dst, { recursive: true });

      const dstScripts = path.join(dst, "scripts");
      if (!pathExists(dstScripts)) {
        fs.cpSync(SHARED_SCRIPTS_DIR, dstScripts, { recursive: true });
      }
    }
    for (const oldSkill of cleanedRetired) {
      fs.rmSync(path.join(destination, oldSkill), { recursive: true, force: true });
    }
  }

  return {
    ok: true,
    code: dryRun ? "DRY_RUN" : "OK",
    destination,
    target,
    scope,
    language,
    installed: [...MATRIX_SKILLS],
    cleanedRetired,
    retiredPresent: remainingRetired
  };
}

/**
 * Remove Matrix v0.5 and any leftover retired v0.4 skill directories from the target directory.
 */
export function uninstallSkills({
  target = "agents",
  scope = "project",
  cwd = process.cwd(),
  home = os.homedir(),
  dryRun = false
} = {}) {
  const invalid = validateInputs({ target, scope, checkLanguage: false });
  if (invalid) return invalid;

  const destination = targetSkillsDir({ target, scope, cwd, home });
  const removed = [];
  const skipped = [];

  for (const skill of [...MATRIX_SKILLS, ...RETIRED_V04_SKILLS]) {
    const dst = path.join(destination, skill);
    if (pathExists(dst)) {
      if (!dryRun) fs.rmSync(dst, { recursive: true, force: true });
      removed.push(skill);
    } else {
      skipped.push(skill);
    }
  }

  return {
    ok: true,
    code: dryRun ? "DRY_RUN" : "OK",
    destination,
    target,
    scope,
    removed,
    skipped
  };
}
