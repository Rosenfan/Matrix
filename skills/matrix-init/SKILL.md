---
name: matrix-init
description: >-
  Set clear PRODUCT.md project boundaries for a new idea, or audit an existing
  messy codebase in plain language before making changes. Use when starting a
  project, defining scope/non-goals, or onboarding onto an existing repo
  (新建项目立边界 / 老项目体检 / 生成 PRODUCT.md).
---

# Matrix Init — Set Boundaries & Audit Existing Projects

Always respond and write `PRODUCT.md` in the user's conversation language. Keep explanations in plain language without technical jargon unless the user asks for code details.

## Step 1: Inspect Read-Only First

Inspect the repository without modifying any files:
- Check top-level files, `README*`, package/build/test configuration, and `git status`.
- Check whether `PRODUCT.md` already exists at the project root.
  - If `PRODUCT.md` exists, show its current contents first and ask whether the user wants to keep it or revise it before overwriting.
- Decide which path applies:
  - **New / Empty Project**: No real application code yet (empty folder, fresh `git init`, or only boilerplate/README). Go to **Path A**.
  - **Existing Codebase**: Application code already exists. Go to **Path B**.

## Path A: New Project (3 Plain-Language Questions)

Ask the user at most **3 short, plain-language questions** and stop to wait for their answers:
1. **Who is this for?** (e.g., just yourself, a specific type of creator/user)
2. **What is the single core pain point it solves right now?**
3. **What is the smallest v1 scope — and what will we explicitly NOT build in v1?**

Once the user replies:
1. Draft a `PRODUCT.md` of **at most 10 lines** covering:
   - Who it is for
   - The 1 core problem
   - Minimal v1 scope
   - Explicit Non-Goals ("What we will NOT do")
2. Show the draft and wait for confirmation, then write `PRODUCT.md` at the repo root.
3. Remind the user to save a baseline Git commit once `PRODUCT.md` looks good.

## Path B: Existing Project Audit (Do NOT Edit Code First)

**HARD RULE**: Never edit application code during `matrix-init`.

1. Read the project layout, main entrypoints, docs, and test/build setup.
2. Output a plain-language report with 3 parts:
   - **Feature Map**: What the project currently does in user terms (not a dump of file names).
   - **Bloat & Risk Spots**: Redundant or half-finished features, duplicated behavior, missing smoke tests, or fragile areas.
   - **Draft `PRODUCT.md` (at most 10 lines)**: Reverse-engineered boundary and explicit Non-Goals based on the product's core purpose.
3. Wait for the user to confirm or tweak the draft before writing `PRODUCT.md`.
4. After saving `PRODUCT.md`, guide the user to:
   - Create a **Git savepoint** (`git commit`) before making feature edits.
   - Add or run basic **core smoke tests** if none exist yet so future edits can be verified safely.
