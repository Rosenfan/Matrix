# Matrix

**面向个人创作者、独立开发者与 Vibe Coder 的 AI 编程防失控护栏。**

**[English](./README.md)** | 中文

---

## 为什么装 Matrix？

现在的 AI 模型写代码很快，但越快越容易出现三个翻车现场：

1. **AI 太听话**：你随口提个想法，AI 二话不说就往项目里堆新模块，改了二十轮后整套代码越来越乱。
2. **改完看不懂**：AI 丢给你一堆看不懂的代码 diff，嘴上说“已完成”，你根本不知道它有没有真跑测试、有没有把旧功能改坏。
3. **优化变成改崩**：做完一版觉得“还不够好”，问 AI 怎么优化，结果 AI 开始过度设计、重构架构，直接把能跑的项目改崩。

Matrix v0.4 不再教强模型怎么写代码，只帮你管住三件事：**写代码前把需求拦下来问清楚、改完用大白话让你能亲自验收、大版本后只做减法不做加法**。你的项目里只会多一个不超过 10 行的 `PRODUCT.md`，不再塞任何 `.matrix/` 隐藏目录。

---

## 30 秒安装

### 方式一：Antigravity（`agy`）一键装插件（推荐）

```bash
agy plugin install https://github.com/Rosenfan/Matrix
```

装好后自带全部 3 个技能，以及一个**零误伤的 `SessionStart` 边界提醒 Hook**（仅当项目根目录有 `PRODUCT.md` 时，在对话启动时提醒模型守住边界；没有则完全静默，绝不打扰日常聊天和改笔误）。

### 方式二：Claude Code 插件

仓库已内置 `.claude-plugin/plugin.json`，可直接按 Claude Code 标准插件加载同一套 `skills/`。

### 方式三：纯 Skill 工具（Codex / OpenCode / Kimi Code / ZCode 等）

```bash
# 使用标准 skills CLI 安装
npx skills add Rosenfan/Matrix

# 或使用 Matrix 零依赖兜底脚本直接安装纯中文版到当前项目 .agents/skills
npx @rosenfan/matrix install --lang zh-CN
```

需要安装到其他目录可加 `--target claude`（`.claude/skills`）、`--target zcode`（`.zcode/skills`）或 `--global`（装到用户主目录）；卸载用 `npx @rosenfan/matrix uninstall`。

---

## 3 个命令怎么用

| 命令 | 什么时候用 | 它会帮你做什么 |
| --- | --- | --- |
| **`matrix-init`** | 刚起步只有模糊想法，或接手一个已经改乱的老项目 | **新项目**：问 3 个白话问题（给谁用、只解决哪 1 个痛点、第一版做什么和**明确不做什么**），落盘一份 ≤10 行的 `PRODUCT.md`。<br>**老项目**：严禁先改代码，先通读仓库输出白话“功能地图 + 冗余隐患 + 倒推 `PRODUCT.md`”，并引导做 Git 存档和补冒烟测试。 |
| **`matrix`** | 日常想加功能、改逻辑或修 Bug | 先读 `PRODUCT.md` 质疑需求是否跑偏，强制给出 **【不改 / 最小改动 / 完整改动】三档白话方案及代价**，**停下来等你拍板才改代码**。<br>改完后真实运行测试并给出 **3 条你能直接点一点验证的白话步骤**，再提醒 Git 存档。（纯问答和单行笔误直接跳过。） |
| **`matrix-prune`** | 做完一版总觉得不够好，想清理优化一下 | **只做减法铁律**：严禁提任何新功能或复杂重构；如果已经够干净就直接说“不用改”。只按**风险从低到高**列出死代码、重复逻辑、越界功能和崩溃隐患，等你勾选后再小步清理并跑全量测试。 |

---

## 它会在你项目里放什么？

- 根目录里**只有一份不超过 10 行的 `PRODUCT.md`**，人和 AI 5 秒钟就能看清项目边界。
- **不再生成 `.matrix/` 目录**、没有状态机锁文件、不碰你的其他 Skill。

---

## 许可证

[MIT](./LICENSE)
