# Matrix v0.4
- **给谁用 / Who**: 个人创作者、独立开发者与 Vibe Coder。
- **核心痛点 / Core Problem**: AI 写代码太听话，容易越改越乱、越加越臃肿、改完说不清有没有改坏。
- **第一版范围 / V1 Scope**: 标准 Agent Plugin 外壳 + 3 个核心 Skill（`matrix-init` / `matrix` / `matrix-prune`，中英文同步）+ 零误伤 `SessionStart` 边界提醒 Hook + 极薄零依赖 `install/uninstall` 兜底 CLI。
- **明确不做 / Non-Goals**:
  - 不做自研多阶段状态机、磁盘事务锁、`.matrix/` 隐藏状态目录或外部技能哈希绑定（如 Matt/Classic 双轨）。
  - 不做复杂重型安装分发器、自升级链路、外部技能审计或终端动画 UI。
  - 不替宿主模型微操写代码过程，不做会误伤正常聊天与改笔误的强拦截。
