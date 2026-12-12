import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  formatFactReport,
  parseVerifyCommands,
  runFactCheck,
  scanTestWeakening
} from "../skills/matrix/scripts/fact-check.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const scriptPath = path.join(root, "skills", "matrix", "scripts", "fact-check.mjs");

function makeTempDir(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function git(cwd, args) {
  const res = spawnSync("git", args, { cwd, encoding: "utf8", windowsHide: true });
  assert.equal(res.status, 0, `git ${args.join(" ")} failed: ${res.stderr}`);
  return res.stdout;
}

function initGitRepo(cwd) {
  git(cwd, ["init"]);
  git(cwd, ["config", "user.email", "test@example.com"]);
  git(cwd, ["config", "user.name", "Test User"]);
}

test("parseVerifyCommands extracts labeled and fallback commands from PROJECT.md", () => {
  const md = [
    "# Demo",
    "## 4. 真实运行验法（Verification）",
    "- Verify: `npm test`",
    "- 验法命令: `npm run lint`",
    "## 5. Notes",
    "- `not-a-verify-cmd`"
  ].join("\n");
  assert.deepEqual(parseVerifyCommands(md), ["npm test", "npm run lint"]);

  const fenced = [
    "# Demo",
    "## Verification",
    "```bash",
    "# comment",
    "node --test",
    "```"
  ].join("\n");
  assert.deepEqual(parseVerifyCommands(fenced), ["node --test"]);

  assert.deepEqual(parseVerifyCommands("# Demo\nNo verification section."), []);
});

test("runFactCheck reports PASS, exposes changed/untracked/Chinese files, and runs PROJECT.md verify", (t) => {
  const dir = makeTempDir(t, "matrix-fact-pass-");
  initGitRepo(dir);

  fs.writeFileSync(path.join(dir, "app.js"), "export const x = 1;\n");
  fs.writeFileSync(
    path.join(dir, "PROJECT.md"),
    "# Demo\n## Verification\n- Verify: `node -e \"console.log('ok 2 tests passed')\"`\n"
  );
  git(dir, ["add", "."]);
  git(dir, ["commit", "-m", "init"]);

  // Modify tracked file + add untracked file with Chinese filename (also simulates out-of-scope edit visibility)
  fs.writeFileSync(path.join(dir, "app.js"), "export const x = 2;\n");
  fs.writeFileSync(path.join(dir, "中文说明.txt"), "hello\n");

  const report = runFactCheck({ cwd: dir });
  assert.equal(report.verdict, "PASS");
  assert.equal(report.anchorFile, "PROJECT.md");
  assert.equal(report.git.isRepo, true);
  assert.deepEqual(report.git.modified, ["app.js"]);
  assert.deepEqual(report.git.added, ["中文说明.txt"]);
  assert.deepEqual(report.git.untracked, ["中文说明.txt"]);
  assert.equal(report.testWeakening.length, 0);
  assert.equal(report.verify.status, "PASS");
  assert.equal(report.verify.source, "PROJECT.md");
  assert.equal(report.verify.freshAfterEdits, true);

  const text = formatFactReport(report);
  assert.match(text, /Matrix Fact Check: PASS/);
  assert.match(text, /中文说明\.txt/);
});

test("runFactCheck handles brand-new Git repos with zero commits cleanly", (t) => {
  const dir = makeTempDir(t, "matrix-fact-zero-commit-");
  initGitRepo(dir);

  fs.writeFileSync(path.join(dir, "staged.js"), "console.log(1);\n");
  git(dir, ["add", "staged.js"]);
  fs.writeFileSync(path.join(dir, "untracked.js"), "console.log(2);\n");

  const report = runFactCheck({
    cwd: dir,
    commands: ["node -e \"console.log('1 test passed')\""]
  });
  assert.equal(report.verdict, "PASS");
  assert.equal(report.git.isRepo, true);
  assert.equal(report.git.hasHead, false);
  assert.deepEqual(report.git.added, ["staged.js", "untracked.js"]);
  assert.deepEqual(report.git.untracked, ["untracked.js"]);
});

test("runFactCheck detects test weakening (deleted tests, .skip, xtest, commented assertions) and fails", (t) => {
  const dir = makeTempDir(t, "matrix-fact-weaken-");
  initGitRepo(dir);

  fs.mkdirSync(path.join(dir, "test"), { recursive: true });
  fs.writeFileSync(
    path.join(dir, "test", "app.test.js"),
    [
      'import assert from "node:assert/strict";',
      'import test from "node:test";',
      'test("a", () => { assert.equal(1, 1); });',
      'test("b", () => { assert.equal(2, 2); });'
    ].join("\n")
  );
  fs.writeFileSync(path.join(dir, "PROJECT.md"), "# Demo\n## Verification\n- Verify: `node --test`\n");
  git(dir, ["add", "."]);
  git(dir, ["commit", "-m", "init"]);

  // Weaken test by deleting one test and skipping the other
  fs.writeFileSync(
    path.join(dir, "test", "app.test.js"),
    [
      'import assert from "node:assert/strict";',
      'import test from "node:test";',
      'test.skip("a", () => { /* assert.equal(1, 1); */ });'
    ].join("\n")
  );

  const report = runFactCheck({ cwd: dir });
  assert.equal(report.verdict, "FAIL");
  const types = new Set(report.testWeakening.map((item) => item.type));
  assert.ok(types.has("REMOVED_TESTS"));
  assert.ok(types.has("SKIPPED_OR_COMMENTED_TEST"));

  const cli = spawnSync(process.execPath, [scriptPath, "--cwd", dir, "--json"], { encoding: "utf8" });
  assert.equal(cli.status, 1);
  assert.equal(JSON.parse(cli.stdout).verdict, "FAIL");
});

test("scanTestWeakening flags xtest, commented assertions, and deleted test files without false positives on string literals", () => {
  const diff = [
    "diff --git a/test/foo.test.js b/test/foo.test.js",
    "+++ b/test/foo.test.js",
    "-assert.equal(a, b);",
    "+// assert.equal(a, b);",
    "+xtest('lazy', () => {});"
  ].join("\n");
  const findings = scanTestWeakening({ diffText: diff, deletedFiles: ["test/old.test.js"] });
  const types = new Set(findings.map((f) => f.type));
  assert.ok(types.has("SKIPPED_OR_COMMENTED_TEST"));
  assert.ok(types.has("DELETED_TEST_FILE"));

  const benignDiff = [
    "diff --git a/test/meta.test.js b/test/meta.test.js",
    "+++ b/test/meta.test.js",
    "+const sample = 'test.skip(\"a\", () => {})';"
  ].join("\n");
  assert.equal(scanTestWeakening({ diffText: benignDiff }).length, 0);
});

test("runFactCheck honestly reports NOT_CONFIGURED when no verify command exists, and degrades on non-Git dirs", (t) => {
  const nonGitDir = makeTempDir(t, "matrix-fact-nongit-");
  fs.writeFileSync(path.join(nonGitDir, "hello.txt"), "hi\n");

  const unconfigured = runFactCheck({ cwd: nonGitDir });
  assert.equal(unconfigured.verdict, "WARN");
  assert.equal(unconfigured.git.isRepo, false);
  assert.equal(unconfigured.verify.status, "NOT_CONFIGURED");
  assert.match(formatFactReport(unconfigured), /NOT_CONFIGURED/);

  const withCmd = runFactCheck({
    cwd: nonGitDir,
    commands: ["node -e \"console.log('smoke ok')\""]
  });
  assert.equal(withCmd.verdict, "WARN");
  assert.equal(withCmd.git.isRepo, false);
  assert.equal(withCmd.verify.status, "PASS");
  assert.equal(withCmd.verify.source, "cli");

  const failingCmd = runFactCheck({
    cwd: nonGitDir,
    commands: ["node -e \"process.exit(1)\""]
  });
  assert.equal(failingCmd.verdict, "FAIL");
  assert.equal(failingCmd.verify.status, "FAIL");
});
