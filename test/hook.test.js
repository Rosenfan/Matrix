import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { evaluateSessionStart } from "../hooks/product-anchor.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const hookScript = path.join(root, "hooks", "product-anchor.mjs");

function runHookProcess(stdinText) {
  return spawnSync(process.execPath, [hookScript], {
    cwd: root,
    input: stdinText,
    encoding: "utf8"
  });
}

test("evaluateSessionStart returns {} when cwd has no anchor even when process.cwd() has one", (t) => {
  const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), "matrix-hook-empty-"));
  t.after(() => fs.rmSync(emptyDir, { recursive: true, force: true }));

  assert.deepEqual(evaluateSessionStart({ cwd: emptyDir }), {});
  assert.deepEqual(evaluateSessionStart({ workspacePaths: [emptyDir] }), {});
  assert.deepEqual(evaluateSessionStart(null), {});
  assert.deepEqual(evaluateSessionStart({}), {});
});

test("evaluateSessionStart prefers PROJECT.md and falls back to legacy PRODUCT.md", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "matrix-hook-doc-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  fs.writeFileSync(path.join(dir, "PRODUCT.md"), "# Legacy\n- Old boundary.\n");
  const legacy = evaluateSessionStart({ cwd: dir });
  assert.match(legacy.injectSteps[0].systemMessage.systemMessage, /PRODUCT\.md/);
  assert.match(legacy.injectSteps[0].systemMessage.systemMessage, /Old boundary\./);

  fs.writeFileSync(path.join(dir, "PROJECT.md"), "# Modern\n- New 1-page anchor.\n");
  const modern = evaluateSessionStart({ cwd: dir });
  assert.match(modern.injectSteps[0].systemMessage.systemMessage, /PROJECT\.md/);
  assert.match(modern.injectSteps[0].systemMessage.systemMessage, /New 1-page anchor\./);
  assert.doesNotMatch(modern.injectSteps[0].systemMessage.systemMessage, /Old boundary\./);

  const fromWorkspace = evaluateSessionStart({ workspacePaths: [dir] });
  assert.match(fromWorkspace.injectSteps[0].systemMessage.systemMessage, /New 1-page anchor\./);
});

test("evaluateSessionStart ignores empty anchor and truncates oversized PROJECT.md", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "matrix-hook-edge-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  fs.writeFileSync(path.join(dir, "PROJECT.md"), "   \n  ");
  assert.deepEqual(evaluateSessionStart({ cwd: dir }), {});

  fs.writeFileSync(path.join(dir, "PROJECT.md"), "x".repeat(4500));
  const result = evaluateSessionStart({ cwd: dir });
  const text = result.injectSteps[0].systemMessage.systemMessage;
  assert.match(text, /\.\.\.\(truncated\)$/);
  assert.ok(text.length < 4300);
});

test("hook CLI reads stdin, injects repo PROJECT.md when targeted, and fails open on bad input", (t) => {
  const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), "matrix-hook-cli-"));
  t.after(() => fs.rmSync(emptyDir, { recursive: true, force: true }));

  const present = runHookProcess(JSON.stringify({ cwd: root }));
  assert.equal(present.status, 0);
  const parsed = JSON.parse(present.stdout);
  assert.match(parsed.injectSteps[0].systemMessage.systemMessage, /Matrix v0\.5/);

  const absent = runHookProcess(JSON.stringify({ cwd: emptyDir }));
  assert.equal(absent.status, 0);
  assert.deepEqual(JSON.parse(absent.stdout), {});

  const invalid = runHookProcess("{broken-json");
  assert.equal(invalid.status, 0);
  assert.deepEqual(JSON.parse(invalid.stdout), {});

  const empty = runHookProcess("");
  assert.equal(empty.status, 0);
  assert.deepEqual(JSON.parse(empty.stdout), {});
});
