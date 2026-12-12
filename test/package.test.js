import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function runNpm(args) {
  const npmCandidates = process.platform === "win32"
    ? [path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js")]
    : [path.resolve(path.dirname(process.execPath), "..", "lib", "node_modules", "npm", "bin", "npm-cli.js")];
  const npmCli = npmCandidates.find((candidate) => fs.existsSync(candidate));
  const executable = npmCli ? process.execPath : "npm";
  const invocation = npmCli ? [npmCli, ...args] : args;
  return spawnSync(executable, invocation, { cwd: root, encoding: "utf8" });
}

test("package.json publishes v0.5.0 with zero dependencies", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  assert.equal(manifest.name, "@rosenfan/matrix");
  assert.equal(manifest.version, "0.5.0");
  assert.equal(manifest.bin.matrix, "bin/matrix.js");
  assert.equal(manifest.dependencies, undefined);
  assert.equal(manifest.devDependencies, undefined);
  assert.equal(manifest.scripts.prepublishOnly, "npm run test && npm run pack:check");
});

test("npm tarball includes unified matrix skill + fact-check.mjs and excludes docs, PROJECT.md, tests, and retired skills", () => {
  const pack = runNpm(["pack", "--dry-run", "--json"]);
  assert.equal(pack.status, 0, pack.stderr);
  const parsed = JSON.parse(pack.stdout);
  const files = parsed[0].files.map((entry) => entry.path);

  const required = [
    "plugin.json",
    ".claude-plugin/plugin.json",
    "hooks.json",
    "hooks/product-anchor.mjs",
    "skills/matrix/SKILL.md",
    "skills/matrix/scripts/fact-check.mjs",
    "locales/zh-CN/skills/matrix/SKILL.md",
    "bin/matrix.js",
    "src/cli.js",
    "src/installer.js",
    "README.md",
    "README.zh-CN.md",
    "LICENSE"
  ];
  for (const file of required) {
    assert.ok(files.includes(file), `Expected ${file} in npm tarball`);
  }

  for (const file of files) {
    assert.equal(file.startsWith("docs/"), false, `Unexpected docs file in tarball: ${file}`);
    assert.equal(file.includes("matrix_v05_handoff"), false);
    assert.notEqual(file, "PROJECT.md");
    assert.notEqual(file, "PRODUCT.md");
    assert.equal(file.includes("matrix-init"), false, `Retired skill in tarball: ${file}`);
    assert.equal(file.includes("matrix-prune"), false, `Retired skill in tarball: ${file}`);
    assert.equal(file.startsWith("test/"), false, `Unexpected test file in tarball: ${file}`);
    assert.equal(file.startsWith(".agents/"), false, `Unexpected .agents file in tarball: ${file}`);
    assert.equal(file.endsWith(".py"), false, `Unexpected Python file in tarball: ${file}`);
  }
});
