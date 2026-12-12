---
id: "03"
title: "声明初始化职责边界并更新活跃索引"
depends_on: ["01"]
---

# 03: 声明初始化职责边界并更新活跃索引

## What to build

让直接开发任务也能从 Helio-skills 的 AGENTS.md 找到初始化职责归属。通过概念和提议的实际行为判断是否需要用户重新决定边界，并让活跃索引反映迁出后的依赖。

## References

- [Spec](../spec.md)
- [迁移上下文](../migration-context.md) 第 6 节，说明排除记录的用途和判定场景。
- [全局 ADR-0004](../../../docs/adr/0004-extract-init-agent-workspace-cli.md)
- [全局 ADR-0003](../../../docs/adr/0003-split-spec-workflow-and-doc-triple-from-init-agent-workspace.md)

## Acceptance criteria

- [ ] AGENTS.md 说明 `.out-of-scope/` 的用途，要求新增 Skill、扩展职责或恢复历史能力前按相关概念查阅记录。未调用任何 Skill、未提旧名称的重建提议也能触发检查。
- [ ] 仓库指令规定检查时机，排除记录按概念说明当前边界、归属和允许的集成，ADR 保存历史权衡。仅收录明确排除且遗忘后易引起重复开发或职责混乱的事项。走查「本轮暂不做」和「尚未排期」，两者均不构成排除决定。
- [ ] `.out-of-scope/agent-workspace-initialization.md` 引用全局 ADR-0004，用稳定项目名 P-005__init-agent-workspace 说明通用 Git 初始化、Agent 骨架、Codex 项目配置和交互式向导的核心实现归属，不含本机绝对路径。
- [ ] 走查重建核心逻辑和在封装内复制逻辑两种提议，均能在实施前说明已有决定、归属和具体冲突，等待用户明确是否重划边界。
- [ ] 正常讨论、调用外部 CLI、评估薄封装和维护允许的集成不会因名称命中而暂停。说明未来有真实使用验证后可薄封装调用外部 CLI，本次不创建封装、独立 SCOPE.md 或治理脚本。
- [ ] GLOSSARY-MAP 移除旧领域活跃条目及失效关系，明确 init-doc-lifecycle 仅要求目标已有 Git 仓库，无须特定初始化工具。检查活跃索引和新增文档链接，保留全局 ADR-0003、ADR-0004 原文及其他 Skill。
