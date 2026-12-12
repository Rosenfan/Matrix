# Matrix

**A local product lead and anti-slacking reviewer for solo builders and Vibe Coders.**

[English](./README.md) | **[中文](./README.zh-CN.md)**

---

## Why Matrix v0.5?

If you build with AI coding agents, you have probably fallen into the **copy-paste loop**: you ask your local agent to build something, lose confidence when it says "Done!" or suggests messy patches, and paste code back into a web chat to ask for a second opinion.

Matrix v0.5 puts that **big-picture product lead + independent reviewer** directly inside your local repo — with **one command (`$matrix`)**, **one living 1-page `PROJECT.md`**, and **zero `.matrix/` state bloat**:

1. **One entry (`$matrix`), zero guesswork**: New idea, messy existing repo, feature request, bug fix, cleanup, or "what should I do next?" — just invoke `$matrix`. It reads your repo first and picks the right mode automatically.
2. **One clear recommendation (no 3-option buck-passing)**: Before editing code, it reads `PROJECT.md` and real files, asks at most **1 blocking question**, and gives **one concrete recommendation** (including telling you honestly when *not* to build something).
3. **Anti-slacking handoff you can trust**: Before handing off code, it runs a zero-dependency deterministic fact-check script (real file changes, test-weakening scan, real verification command run), spins up an independent read-only review to catch stubs/fake logic, and delivers a **4-part plain-language summary + next-step compass**.

---

## Install in 30 Seconds

### Option 1: Antigravity (`agy`) Plugin (Recommended)

```bash
agy plugin install https://github.com/Rosenfan/Matrix
```

Includes the unified `$matrix` skill, its bundled `fact-check.mjs` script, and a zero-intrusion `SessionStart` hook that loads `PROJECT.md` (with automatic fallback for legacy `PRODUCT.md`) and stays silent (`{}`) on projects without one.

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

Add `--target claude` (`.claude/skills`), `--target zcode` (`.zcode/skills`), or `--global` if needed.
Upgrading from v0.4? Run `npx @rosenfan/matrix install --force` — it updates `$matrix` and automatically cleans up the retired `matrix-init` and `matrix-prune` directories. To remove completely: `npx @rosenfan/matrix uninstall`.

---

## How `$matrix` Works

| Situation | What `$matrix` does automatically |
| --- | --- |
| **New idea or existing repo without `PROJECT.md`** | Reads first without editing code, asks at most 1 question at a time, and creates a living **1-page `PROJECT.md`** (30–50 lines: purpose & non-goals, module map, rejected ideas, verification commands). |
| **Feature, change, bug fix, or "what next?"** | Checks `PROJECT.md` + real code, restates your real goal, challenges pseudo-requirements, and gives **one clear recommendation + trade-off** — waits for your OK before editing. |
| **After coding** | Runs `scripts/fact-check.mjs` (real diff + test-weakening scan + real verification command) → independent read-only review for substantive slacking → **4-part plain-language handoff** + restrained next-step compass. |
| **"This repo feels messy — clean it up"** | **Subtract-only**: cleans zero-risk dead code autonomously after checking for a clean Git savepoint, and surfaces only the top 1–3 structural trade-offs with one clear recommendation each. |

*(Pure Q&A, read-only lookups, and obvious 1-line typo fixes skip the gate automatically.)*

---

## What It Puts in Your Project

- **Only `PROJECT.md` (1 page, 30–50 lines)** at your project root — automatically kept up to date by `$matrix` (and backward-compatible with v0.4 `PRODUCT.md`).
- **No `.matrix/` folder, no runtime lockfiles, zero npm dependencies.**

---

## License

[MIT](./LICENSE)
