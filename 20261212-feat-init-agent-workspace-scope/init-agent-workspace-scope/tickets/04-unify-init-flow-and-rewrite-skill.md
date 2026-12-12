---
id: "04"
title: "串联一键初始化全流程并改写 SKILL.md"
depends_on: ["01", "02", "03"]
---

# 04: 串联一键初始化全流程并改写 SKILL.md

## What to build

将 `init-agent-workspace` 收敛为面向任意项目的单一、幂等、纯本地初始化流程，并完成入口串联、技能说明改写与全流程验证：

- **一键全流程串联**：用户显式调用后一次跑完全部 5 步（第 1 步 **git 身份门禁** → 第 2 步 Codex 全局配置 → 第 3 步 **Git 环境** → 第 4 步项目侧 **Agent 前置环境** → 第 5 步首次提交），无需逐项确认；透传并统一支持 `--dry-run`、`--json`、`--no-commit`、`--remote <url>` 等参数。
- **前置门禁保证**：当 **git 身份门禁**未通过或 `codex` 可执行文件不存在时，在改动任何全局配置文件或项目文件之前以非零状态退出并清晰报错。
- **改写 `SKILL.md`**：由原有的“能力路由表 + 规划中蓝图”改写为上述单一初始化流程，清晰说明“先读参考文档、优先用脚本、不手改用户配置、交付时汇报变更/备份/校验/告警/收尾步骤”的执行规范；原“规划中”的 Agent 工作区骨架与 Git 仓库初始化标记为已实现；保持仅显式调用时触发并符合仓库多宿主显式触发约定；遵循零感知约束，全文不提及 `init-doc-lifecycle`。
- **全流程端到端验证**：补齐覆盖“第 1 步到第 5 步”完整链路的隔离端到端测试（包括身份门禁阻断时全局 `~/.codex` 亦未被改动、空项目一次跑通与幂等重跑），并确认仓库触发检查脚本通过。

## References

- [Spec](../spec.md)
- [init-agent-workspace 术语表](../../../docs/domains/init-agent-workspace/GLOSSARY.md)
- [ADR-0002: 多宿主显式触发策略](../../../docs/adr/0002-multi-host-explicit-invocation-policy.md)
- [ADR-0003: Spec 归档与个人文档约定从 init-agent-workspace 拆出](../../../docs/adr/0003-split-spec-workflow-and-doc-triple-from-init-agent-workspace.md)

## Acceptance criteria

- [ ] 单次调用可依次完成 5 个步骤并在交付输出中汇总变更项、备份路径、校验结果、差异/告警与收尾步骤；支持 `--dry-run`、`--json`、`--no-commit`、`--remote <url>`
- [ ] 无有效 git 身份时，全流程在第一步即非零退出，既不改动项目目录也不改动 `$CODEX_HOME`
- [ ] 完整流程重复运行呈幂等：不产生重复配置变更、不新增备份文件、不产生重复提交
- [ ] `SKILL.md` 已改写为单一初始化流程，不含任何 Spec 归档或 `init-doc-lifecycle` 提及，且 Agent 工作区骨架与 Git 仓库初始化均不再标注为“规划中”
- [ ] 全流程端到端测试全部通过，且 `scripts/check-triggers.mjs` 静态检查通过
