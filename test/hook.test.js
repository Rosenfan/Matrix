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

test("evaluateSessionStart returns {} when cwd has no PRODUCT.md even when process.cwd() has one", (t) => {
  const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), "matrix-hook-empty-"));
  t.after(() => fs.rmSync(emptyDir, { recursive: true, force: true }));

  assert.deepEqual(evaluateSessionStart({ cwd: emptyDir }), {});
  assert.deepEqual(evaluateSessionStart({ workspacePaths: [emptyDir] }), {});
  assert.deepEqual(evaluateSessionStart(null), {});
  assert.deepEqual(evaluateSessionStart({}), {});
});

test("evaluateSessionStart injects PRODUCT.md from payload cwd or workspacePaths", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "matrix-hook-doc-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, "PRODUCT.md"), "# Demo\n- Keep it tiny.\n");

  const fromCwd = evaluateSessionStart({ cwd: dir });
  assert.match(fromCwd.injectSteps[0].systemMessage.systemMessage, /# Demo/);
  assert.match(fromCwd.injectSteps[0].systemMessage.systemMessage, /Keep it tiny\./);

  const fromWorkspace = evaluateSessionStart({ workspacePaths: [dir] });
  assert.match(fromWorkspace.injectSteps[0].systemMessage.systemMessage, /Keep it tiny\./);
});

test("evaluateSessionStart ignores empty PRODUCT.md and truncates oversized PRODUCT.md", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "matrix-hook-edge-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  fs.writeFileSync(path.join(dir, "PRODUCT.md"), "   \n  ");
  assert.deepEqual(evaluateSessionStart({ cwd: dir }), {});

  fs.writeFileSync(path.join(dir, "PRODUCT.md"), "x".repeat(2500));
  const result = evaluateSessionStart({ cwd: dir });
  const text = result.injectSteps[0].systemMessage.systemMessage;
  assert.match(text, /\.\.\.\(truncated\)$/);
  assert.ok(text.length < 2300);
});

test("hook CLI reads stdin, injects repo PRODUCT.md when targeted, and fails open on bad input", (t) => {
  const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), "matrix-hook-cli-"));
  t.after(() => fs.rmSync(emptyDir, { recursive: true, force: true }));

  const present = runHookProcess(JSON.stringify({ cwd: root }));
  assert.equal(present.status, 0);
  const parsed = JSON.parse(present.stdout);
  assert.match(parsed.injectSteps[0].systemMessage.systemMessage, /Matrix v0\.4/);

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
