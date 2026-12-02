# Matrix

**AI coding guardrails for solo builders and Vibe Coders.**

[English](./README.md) | **[中文](./README.zh-CN.md)**

---

## Why Matrix?

Modern AI coding models write code fast. Too fast. Without guardrails, three things happen to almost every project:

1. **You ask for an idea, and the AI says "yes" to everything** — after 20 prompts your app is bloated and fragile.
2. **After edits, you get a wall of code diff** — it says "Done!", yet you can't tell whether it actually tested anything or broke existing flows.
3. **You ask "how can I clean up or improve this?"** — and the AI invents new modules and rewrites everything until it crashes.

Matrix v0.4 doesn't micro-manage how the AI writes code. It puts **3 simple guardrails** around your project — plus one tiny `PRODUCT.md` boundary file (≤ 10 lines). No hidden `.matrix/` folder, no state machine bloat.

---

## Install in 30 Seconds

### Option 1: Antigravity (`agy`) Plugin (Recommended)

```bash
agy plugin install https://github.com/Rosenfan/Matrix
```

Includes the 3 core skills plus a lightweight, zero-intrusion `SessionStart` hook that automatically reminds the agent of your `PRODUCT.md` when a project has one.

### Option 2: Claude Code Plugin

Install directly from this repository as a Claude Code plugin (`.claude-plugin/plugin.json` shares the same `skills/`).

### Option 3: Pure Skill Tools (Codex, OpenCode, Kimi Code, ZCode, etc.)

```bash
# Using Vercel's skills CLI
npx skills add Rosenfan/Matrix

# Or using Matrix's zero-dependency fallback CLI (supports en / zh-CN)
npx @rosenfan/matrix install
npx @rosenfan/matrix install --lang zh-CN
```

Add `--target claude` (`.claude/skills`), `--target zcode` (`.zcode/skills`), or `--global` if needed. To remove: `npx @rosenfan/matrix uninstall`.

---

## The 3 Commands

| Command | When to use it | What it actually does |
| --- | --- | --- |
| **`matrix-init`** | Starting a fuzzy new idea, or opening an existing messy repo | **New project**: asks 3 plain questions and creates a ≤10-line `PRODUCT.md` (including what NOT to build).<br>**Existing project**: reads first without editing code, gives a plain-language Feature Map + Bloat Spots + draft `PRODUCT.md`, and reminds you to take a Git savepoint. |
| **`matrix`** | Asking for a new feature, behavior change, or bug fix | Checks `PRODUCT.md`, challenges unnecessary bloat, and gives **3 plain options (Don't change / Minimal / Full)** — **stops and waits for your pick** before touching code.<br>After coding, runs real test/build checks and gives **3 plain-language steps** you can click/run yourself to verify. *(Pure Q&A and 1-line typo fixes skip the gate.)* |
| **`matrix-prune`** | After finishing a milestone, when the app feels bloated or messy | **Subtract-only iron law**: never proposes new features or big rewrites. Scans against `PRODUCT.md` for dead code, duplicates, off-scope bloat, and real crash bugs, sorted from **low risk → high risk**, then cleans only what you check off and runs the full test suite. |

---

## What It Puts in Your Project

- **Only `PRODUCT.md` (≤ 10 lines)** at your project root — readable by humans and AI in 5 seconds.
- **No `.matrix/` folder, no runtime lockfiles, no database.**
- **Zero-intrusion `SessionStart` hook (in `agy`)**: quietly loads `PRODUCT.md` when present, stays completely silent (`{}`) on projects without one, and never blocks normal chats or quick typo fixes.

---

## License

[MIT](./LICENSE)
