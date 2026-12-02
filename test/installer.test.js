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

test("installSkills copies 3 skills cleanly without creating .matrix/ or touching other skills", (t) => {
  const project = makeTempDir(t, "matrix-install-");
  const unrelated = path.join(project, ".agents", "skills", "custom-skill");
  fs.mkdirSync(unrelated, { recursive: true });
  fs.writeFileSync(path.join(unrelated, "SKILL.md"), "# Custom\n");

  const result = installSkills({ cwd: project });
  assert.equal(result.ok, true);
  assert.equal(result.code, "OK");
  assert.deepEqual(result.installed, [...MATRIX_SKILLS]);
  assert.equal(fs.existsSync(path.join(project, ".matrix")), false);
  for (const skill of MATRIX_SKILLS) {
    assert.ok(fs.existsSync(path.join(project, ".agents", "skills", skill, "SKILL.md")));
  }
  assert.equal(fs.readFileSync(path.join(unrelated, "SKILL.md"), "utf8"), "# Custom\n");
});

test("installSkills supports zh-CN, alternate targets, global scope, and --force guard", (t) => {
  const project = makeTempDir(t, "matrix-lang-");
  const home = makeTempDir(t, "matrix-home-");

  const dry = installSkills({ cwd: project, language: "zh-CN", dryRun: true });
  assert.equal(dry.ok, true);
  assert.equal(dry.code, "DRY_RUN");
  assert.equal(fs.existsSync(path.join(project, ".agents", "skills", "matrix")), false);

  const zh = installSkills({ cwd: project, language: "zh-CN", target: "claude" });
  assert.equal(zh.ok, true);
  assert.match(fs.readFileSync(path.join(project, ".claude", "skills", "matrix", "SKILL.md"), "utf8"), /三档白话方案/);

  const blocked = installSkills({ cwd: project, language: "en", target: "claude" });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, "ALREADY_EXISTS");

  const forced = installSkills({ cwd: project, language: "en", target: "claude", force: true });
  assert.equal(forced.ok, true);
  assert.match(fs.readFileSync(path.join(project, ".claude", "skills", "matrix", "SKILL.md"), "utf8"), /3 plain-language options/);

  const globalZcode = installSkills({ scope: "global", target: "zcode", home });
  assert.equal(globalZcode.ok, true);
  assert.ok(fs.existsSync(path.join(home, ".zcode", "skills", "matrix-prune", "SKILL.md")));
});

test("installSkills detects retired v0.3 skills and uninstallSkills removes only v0.4 Matrix skills", (t) => {
  const project = makeTempDir(t, "matrix-uninstall-");
  const custom = path.join(project, ".agents", "skills", "keep-me");
  const retired = path.join(project, ".agents", "skills", "matrix-open");
  fs.mkdirSync(custom, { recursive: true });
  fs.mkdirSync(retired, { recursive: true });
  fs.writeFileSync(path.join(custom, "SKILL.md"), "keep");
  fs.writeFileSync(path.join(retired, "SKILL.md"), "old");

  const installed = installSkills({ cwd: project });
  assert.equal(installed.ok, true);
  assert.deepEqual(installed.retiredPresent, ["matrix-open"]);

  const removed = uninstallSkills({ cwd: project });
  assert.equal(removed.ok, true);
  assert.deepEqual(removed.removed, [...MATRIX_SKILLS]);
  for (const skill of MATRIX_SKILLS) {
    assert.equal(fs.existsSync(path.join(project, ".agents", "skills", skill)), false);
  }
  assert.ok(fs.existsSync(path.join(custom, "SKILL.md")));
});

test("CLI supports install/init/uninstall, --version, --help, and fails cleanly on invalid input", (t) => {
  const project = makeTempDir(t, "matrix-cli-");
  const home = makeTempDir(t, "matrix-cli-home-");
  const env = { ...process.env, HOME: home, USERPROFILE: home };

  const ver = spawnSync(process.execPath, [cliBin, "--version"], { encoding: "utf8", env });
  assert.equal(ver.status, 0);
  assert.equal(ver.stdout.trim(), "0.4.0");

  const help = spawnSync(process.execPath, [cliBin, "--help"], { encoding: "utf8", env });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /agy plugin install/);

  const inst = spawnSync(process.execPath, [cliBin, "install", project, "--lang", "zh-CN", "--json"], { encoding: "utf8", env });
  assert.equal(inst.status, 0);
  assert.equal(JSON.parse(inst.stdout).ok, true);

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
