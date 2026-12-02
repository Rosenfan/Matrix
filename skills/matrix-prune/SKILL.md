---
name: matrix-prune
description: >-
  Run a strict subtract-only cleanup check after a milestone or when the user
  asks how to improve, optimize, or tidy up the project: never suggest new
  features or rewrites, only list low-to-high risk deletions aligned with
  PRODUCT.md (大版本减法体检 / 清理冗余代码 / 禁止乱加新功能).
---

# Matrix Prune — Subtract-Only Cleanup Check

Always respond in the user's conversation language. Keep every finding and risk note in plain language.

## Iron Law: Subtract Only

- **NEVER** propose new features, new modules, new abstractions, new dependencies, or big architectural rewrites.
- If the codebase is already clean, small, and aligned with `PRODUCT.md`, tell the user plainly: **"It's already clean and good enough — no changes needed."** (or **"现在已经够干净够用了，不用改。"**) and stop.

## Step 1: Read-Only Scan Against `PRODUCT.md`

1. Read `PRODUCT.md` at the project root (if missing, suggest running `matrix-init` first so cleanup has a clear boundary).
2. Scan the codebase read-only strictly for these 4 things:
   - **Dead code & unused files**: Unreferenced helpers, stale configs, leftover backup files.
   - **Obvious duplicate logic**: Repeated blocks that inflate bug surface and can be collapsed safely.
   - **Off-scope bloat**: Features or options that drift outside `PRODUCT.md` or violate its Non-Goals.
   - **Real crash or data-loss hazards**: Concrete failure bugs (skip stylistic nitpicks).

## Step 2: Risk-Sorted Checklist (HARD STOP)

Present candidates sorted from **lowest risk to highest risk**, numbered clearly:
- What it is (plain description + file path)
- Why removing or simplifying it helps
- Potential risk if removed

**HARD STOP**: Ask the user to check off which numbered items they want cleaned up (or reply "none"). **Do NOT delete or edit any files before the user explicitly confirms.**

## Step 3: Small-Step Cleanup & Full Verification

Once the user selects items:
1. Remind the user to ensure a Git savepoint exists before cleanup starts.
2. Clean up **only the approved items**, one small step at a time.
3. Run the **full test and build suite** after cleanup and report real observed results.
4. Provide **3 plain-language verification steps** to confirm core functionality still works, and remind the user to make a Git savepoint.
