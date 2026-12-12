import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { MATRIX_SKILLS, installSkills, uninstallSkills } from "../src/installer.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cliBin = path.join(root, "bin", "matrix.js");

function makeTempDir(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("installSkills copies unified matrix skill + scripts/fact-check.mjs without touching other skills", (t) => {
  const project = makeTempDir(t, "matrix-install-");
  const unrelated = path.join(project, ".agents", "skills", "custom-skill");
  fs.mkdirSync(unrelated, { recursive: true });
  fs.writeFileSync(path.join(unrelated, "SKILL.md"), "# Custom\n");

  const result = installSkills({ cwd: project });
  assert.equal(result.ok, true);
  assert.equal(result.code, "OK");
  assert.deepEqual(result.installed, ["matrix"]);
  assert.equal(fs.existsSync(path.join(project, ".matrix")), false);
  assert.ok(fs.existsSync(path.join(project, ".agents", "skills", "matrix", "SKILL.md")));
  assert.ok(fs.existsSync(path.join(project, ".agents", "skills", "matrix", "scripts", "fact-check.mjs")));
  assert.equal(fs.existsSync(path.join(project, ".agents", "skills", "matrix-init")), false);
  assert.equal(fs.existsSync(path.join(project, ".agents", "skills", "matrix-prune")), false);
  assert.equal(fs.readFileSync(path.join(unrelated, "SKILL.md"), "utf8"), "# Custom\n");
});

test("installSkills supports zh-CN (including scripts/fact-check.mjs), alternate targets, global scope, and --force guard", (t) => {
  const project = makeTempDir(t, "matrix-lang-");
  const home = makeTempDir(t, "matrix-home-");

  const dry = installSkills({ cwd: project, language: "zh-CN", dryRun: true });
  assert.equal(dry.ok, true);
  assert.equal(dry.code, "DRY_RUN");
  assert.equal(fs.existsSync(path.join(project, ".agents", "skills", "matrix")), false);

  const zh = installSkills({ cwd: project, language: "zh-CN", target: "claude" });
  assert.equal(zh.ok, true);
  assert.match(fs.readFileSync(path.join(project, ".claude", "skills", "matrix", "SKILL.md"), "utf8"), /唯一主推方案/);
  assert.ok(
    fs.existsSync(path.join(project, ".claude", "skills", "matrix", "scripts", "fact-check.mjs")),
    "zh-CN install must also copy scripts/fact-check.mjs"
  );

  const blocked = installSkills({ cwd: project, language: "en", target: "claude" });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, "ALREADY_EXISTS");

  const forced = installSkills({ cwd: project, language: "en", target: "claude", force: true });
  assert.equal(forced.ok, true);
  assert.match(fs.readFileSync(path.join(project, ".claude", "skills", "matrix", "SKILL.md"), "utf8"), /one concrete recommendation/);

  const globalZcode = installSkills({ scope: "global", target: "zcode", home });
  assert.equal(globalZcode.ok, true);
  assert.ok(fs.existsSync(path.join(home, ".zcode", "skills", "matrix", "SKILL.md")));
  assert.ok(fs.existsSync(path.join(home, ".zcode", "skills", "matrix", "scripts", "fact-check.mjs")));
});

test("install --force and uninstall automatically clean retired v0.4 skills while keeping custom skills", (t) => {
  const project = makeTempDir(t, "matrix-upgrade-");
  const skillsRoot = path.join(project, ".agents", "skills");
  for (const name of ["keep-me", "matrix", "matrix-init", "matrix-prune", "matrix-open"]) {
    fs.mkdirSync(path.join(skillsRoot, name), { recursive: true });
    fs.writeFileSync(path.join(skillsRoot, name, "SKILL.md"), name);
  }

  const upgraded = installSkills({ cwd: project, force: true });
  assert.equal(upgraded.ok, true);
  assert.deepEqual(upgraded.cleanedRetired, ["matrix-init", "matrix-prune"]);
  assert.deepEqual(upgraded.retiredPresent, ["matrix-open"]);
  assert.equal(fs.existsSync(path.join(skillsRoot, "matrix-init")), false);
  assert.equal(fs.existsSync(path.join(skillsRoot, "matrix-prune")), false);
  assert.ok(fs.existsSync(path.join(skillsRoot, "matrix", "scripts", "fact-check.mjs")));
  assert.ok(fs.existsSync(path.join(skillsRoot, "keep-me", "SKILL.md")));

  // Re-create retired v0.4 dir to confirm uninstall cleans both v0.5 and leftover v0.4 dirs
  fs.mkdirSync(path.join(skillsRoot, "matrix-prune"), { recursive: true });
  const removed = uninstallSkills({ cwd: project });
  assert.equal(removed.ok, true);
  assert.deepEqual(removed.removed, ["matrix", "matrix-prune"]);
  assert.equal(fs.existsSync(path.join(skillsRoot, "matrix")), false);
  assert.equal(fs.existsSync(path.join(skillsRoot, "matrix-prune")), false);
  assert.ok(fs.existsSync(path.join(skillsRoot, "keep-me", "SKILL.md")));
});

test("CLI supports install --lang zh-CN (with fact-check.mjs), init, uninstall, --version, --help", (t) => {
  const project = makeTempDir(t, "matrix-cli-");
  const home = makeTempDir(t, "matrix-cli-home-");
  const env = { ...process.env, HOME: home, USERPROFILE: home };

  const ver = spawnSync(process.execPath, [cliBin, "--version"], { encoding: "utf8", env });
  assert.equal(ver.status, 0);
  assert.equal(ver.stdout.trim(), "0.5.0");

  const help = spawnSync(process.execPath, [cliBin, "--help"], { encoding: "utf8", env });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /agy plugin install/);

  const inst = spawnSync(process.execPath, [cliBin, "install", project, "--lang", "zh-CN", "--json"], { encoding: "utf8", env });
  assert.equal(inst.status, 0);
  assert.equal(JSON.parse(inst.stdout).ok, true);
  assert.ok(fs.existsSync(path.join(project, ".agents", "skills", "matrix", "scripts", "fact-check.mjs")));

  const aliasInit = spawnSync(process.execPath, [cliBin, "init", project, "--force", "--json"], { encoding: "utf8", env });
  assert.equal(aliasInit.status, 0);
  assert.equal(JSON.parse(aliasInit.stdout).ok, true);

  const uninst = spawnSync(process.execPath, [cliBin, "uninstall", project, "--json"], { encoding: "utf8", env });
  assert.equal(uninst.status, 0);
  assert.deepEqual(JSON.parse(uninst.stdout).removed, [...MATRIX_SKILLS]);

  const badCmd = spawnSync(process.execPath, [cliBin, "doctor"], { encoding: "utf8", env });
  assert.equal(badCmd.status, 2);

  const badOpt = spawnSync(process.execPath, [cliBin, "install", project, "--with-mattpocock"], { encoding: "utf8", env });
  assert.equal(badOpt.status, 2);
});
