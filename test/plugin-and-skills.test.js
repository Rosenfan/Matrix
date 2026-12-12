import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

const ANTIGRAVITY_ALLOWED_PLUGIN_KEYS = new Set([
  "name", "displayName", "version", "description", "logo",
  "suggestedPrompts", "author", "homepage", "repository", "disabled"
]);

test("plugin.json complies strictly with Antigravity manifest fields", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "plugin.json"), "utf8"));
  for (const key of Object.keys(manifest)) {
    assert.ok(ANTIGRAVITY_ALLOWED_PLUGIN_KEYS.has(key), `Unsupported Antigravity plugin.json field: ${key}`);
  }
  assert.equal(manifest.name, "matrix");
  assert.equal(manifest.version, pkg.version);
  assert.ok(typeof manifest.description === "string" && manifest.description.length > 20);
  assert.ok(Array.isArray(manifest.suggestedPrompts) && manifest.suggestedPrompts.length === 3);
  for (const prompt of manifest.suggestedPrompts) {
    assert.match(prompt, /\$matrix/);
  }
  assert.ok(manifest.homepage.startsWith("https://"));
  assert.ok(manifest.repository.url.startsWith("https://"));
});

test(".claude-plugin/plugin.json defines a valid Claude Code manifest", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, ".claude-plugin", "plugin.json"), "utf8"));
  assert.equal(manifest.name, "matrix");
  assert.equal(manifest.version, pkg.version);
  assert.ok(typeof manifest.description === "string" && manifest.description.length > 20);
});

test("hooks.json uses Antigravity flat SessionStart contract and references an existing script", () => {
  const hooks = JSON.parse(fs.readFileSync(path.join(root, "hooks.json"), "utf8"));
  const anchor = hooks["matrix-product-anchor"];
  assert.ok(anchor && anchor.enabled === true);
  assert.ok(Array.isArray(anchor.SessionStart) && anchor.SessionStart.length === 1);
  const handler = anchor.SessionStart[0];
  assert.equal(handler.type, "command");
  assert.equal(handler.matcher, undefined, "SessionStart handlers must be flat without matcher");
  assert.equal(handler.hooks, undefined, "SessionStart handlers must be flat without nested hooks");
  assert.equal(handler.command, "node ./hooks/product-anchor.mjs");
  assert.ok(fs.existsSync(path.join(root, "hooks", "product-anchor.mjs")));
});

test("root PROJECT.md exists, stays within 1 page (30-50 lines), and replaces legacy PRODUCT.md", () => {
  assert.equal(fs.existsSync(path.join(root, "PRODUCT.md")), false, "Legacy PRODUCT.md should be replaced by PROJECT.md");
  const projectFile = path.join(root, "PROJECT.md");
  assert.ok(fs.existsSync(projectFile));
  const raw = fs.readFileSync(projectFile, "utf8").trimEnd();
  const lines = raw.split(/\r?\n/);
  assert.ok(lines.length >= 25 && lines.length <= 55, `PROJECT.md has ${lines.length} lines, expected 1-page (~30-50 lines)`);
  assert.match(raw, /Non-Goals|明确不做/);
  assert.match(raw, /模块地图|Module Map/);
  assert.match(raw, /决策|否决|Decisions/);
  assert.match(raw, /- Verify: `/);
});

test("unified matrix skill exists in EN and zh-CN with scripts/fact-check.mjs and v0.5 rules", () => {
  assert.ok(fs.existsSync(path.join(root, "skills", "matrix", "scripts", "fact-check.mjs")));

  for (const base of [path.join(root, "skills"), path.join(root, "locales", "zh-CN", "skills")]) {
    const entries = fs.readdirSync(base, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    assert.deepEqual(entries, ["matrix"], `Expected only unified matrix skill in ${base}`);

    const content = fs.readFileSync(path.join(base, "matrix", "SKILL.md"), "utf8");
    assert.match(content, /^---\r?\nname: matrix\r?\ndescription:/m);
    assert.match(content, /PROJECT\.md/);
    assert.match(content, /scripts\/fact-check\.mjs/);
    assert.match(content, /one concrete recommendation|唯一主推方案/);
    assert.match(content, /Never reject|严禁以代码风格/);
    assert.equal(content.includes("matrix-runtime.mjs"), false, "must not reference legacy runtime");
    assert.equal(content.includes(".matrix/"), false, "must not reference legacy .matrix/");
  }
});
