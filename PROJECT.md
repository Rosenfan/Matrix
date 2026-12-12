# Matrix v0.5 — 项目全景锚点

## 1. 核心定位与红线
- **给谁用**：个人创作者、独立开发者与 Vibe Coder。
- **解决什么问题**：把原本被迫切回网页端扮演的“全局产品总控 + 防偷懒独立监理”直接内置进本地项目，让 AI 动手前敢说不、交差时拿硬证据。
- **明确不做（Non-Goals）**：
  - 不做 `.matrix/` 隐藏状态目录、多阶段状态机、磁盘事务锁或外部技能哈希绑定。
  - 不引入任何第三方 npm 依赖，不做重型分发器、自升级链路或终端动画 UI。
  - 不把防偷懒检查挂到 `Stop` Hook 上误伤日常聊天与定调停顿；不替宿主强模型微操中段写代码过程。

## 2. 模块地图
- `skills/matrix/SKILL.md`：唯一核心入口 `$matrix`（英/双语自动跟随），自动识别立锚、定调、分层清理与交差监理。
- `skills/matrix/scripts/fact-check.mjs`：随技能分发的零依赖防偷懒事实单脚本，核查真实文件改动、测试弱化痕迹并代跑真实运行验法。
- `locales/zh-CN/skills/matrix/SKILL.md`：纯中文版 `$matrix` 技能（安装器分发时同步携带 `scripts/fact-check.mjs`）。
- `hooks/product-anchor.mjs` & `hooks.json`：零误伤 `SessionStart` Hook，优先注入 `PROJECT.md`，向下兼容旧版 `PRODUCT.md`，无锚点项目静默返回 `{}`。
- `bin/matrix.js`、`src/cli.js`、`src/installer.js`：极薄兜底 CLI，供纯 Skill 工具安装/卸载并自动清理 v0.3/v0.4 退役技能目录。
- `plugin.json` & `.claude-plugin/plugin.json`：Antigravity 与 Claude Code 标准插件清单。
- `test/*.test.js`：基于 `node --test` 的全量自动化单测（Hook、事实单脚本、安装器、打包与插件规范）。

## 3. 决策与否决记录
- **否决保留 3 个独立技能目录（`matrix-init` / `matrix-prune`）**：保留薄壳转发会让插件列表继续显示 3 个入口，违背唯一入口初衷；改由 `$matrix` 描述词语义兜底，并在 `installer.js` 升级/卸载时自动清理残留旧目录。
- **否决用 `Stop` Hook 触发防偷懒事实单**：脏工作区里日常问答或定调等待拍板会误触发卡顿，且纯 Skill 工具不支持 Hook；改由脚本随 `skills/matrix/scripts/` 分发并在交差前由 `$matrix` 显式调用代跑验法。
- **否决 A/B/C 三档菜单甩锅**：非技术用户难以在三档里盲选，改为先看全局代码后亮明唯一主推方案与唯一代价。
- **否决独立复核挑代码风格刺**：只读子代理复核仅抓实质偷懒（未达标、假逻辑/空壳、吞报错、削弱测试、越界改无关文件），严禁因风格或过度抽象打回。

## 4. 真实运行验法（Verification）
- Verify: `npm test`
- Verify: `npm run pack:check`
