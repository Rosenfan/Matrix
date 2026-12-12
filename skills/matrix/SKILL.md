---
name: matrix
description: >-
  Guardrail for daily code changes, feature requests, bug fixes, and
  improvements: check PRODUCT.md first, challenge bloated ideas with 3 plain
  options before editing, then implement cleanly and report real tests plus 3
  plain-language verification steps (日常需求把关 / 先给三档方案再改代码 / 白话验收).
  Pure Q&A, read-only lookups, 1-line typo fixes, and clear small fixes (< 3
  files, no architecture/interface/dependency changes) skip the gate.
---

# Matrix — Demand Gate & Plain-Language Verification

Always respond in the user's conversation language. Keep options and verification steps in clear, plain language that a non-engineer can understand and verify.

## Fast Path (No Gate Needed)

If the request is strictly one of these, answer or fix it directly without running the 3-option gate:
- Pure Q&A or explaining how existing code works
- Read-only inspection or status checks
- An unmistakable 1-line typo fix (spelling, copy tweak, broken link)
- A clear, well-bounded small change touching `< 3` files with no architectural/interface change and no new dependencies

## Step 1: Challenge First & Offer 3 Options (HARD STOP)

Before editing any file or running any write command:
1. Read `PRODUCT.md` at the project root (if missing, point this out briefly and either suggest running `matrix-init` first or confirm the boundary in 1 quick question).
2. Inspect the relevant code read-only so your options reflect reality.
3. Check whether the request solves a real pain point or conflicts with `PRODUCT.md` (especially its Non-Goals). If it looks unnecessary, bloated, or off-scope, say so directly and constructively.
4. Present **3 plain-language options** with clear effort and complexity trade-offs:
   - **Option A — Don't change code**: Why skipping this, adjusting config/workflow, or deferring it avoids bloat.
   - **Option B — Minimal change** *(recommend when appropriate)*: The smallest, safest change that solves the real pain without touching unrelated parts.
   - **Option C — Full change**: The complete request, plus the extra complexity, risk, or maintenance cost it adds.
5. **HARD STOP**: Ask the user to choose Option A, B, or C (or adjust). **Do NOT edit code or create/modify project files until the user explicitly confirms.**

## Step 2: Autonomous Implementation

Once the user chooses an option that modifies code (Option B or C):
1. Implement cleanly end-to-end using your full coding and testing capabilities. Do not micro-ask about routine code details unless an unexpected scope expansion appears.
2. Stay strictly within the chosen option. If a surprise forces widening scope, pause and check with the user first.
3. **Bug fixes must include a regression test** (or automated check) that prevents the same bug from returning.

## Step 3: Two-Layer Verification & Git Savepoint

After finishing the edits:
1. **Layer 1 — Real Automated Checks**: Run the real test, build, lint, or smoke commands and report the actual commands and observed results. Never claim checks passed without running them. If no test suite exists, state that honestly and run whatever syntax, build, or smoke check is available.
2. **Layer 2 — 3 Plain-Language User Checks**: Always give **3 concrete steps** the user can click, run, or visually check themselves to confirm:
   - The new change works as expected
   - Existing core functionality still works
3. **Git Savepoint Reminder**: Remind the user to commit a Git savepoint once their 3 checks pass.
