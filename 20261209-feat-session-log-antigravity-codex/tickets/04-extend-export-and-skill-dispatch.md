---
id: "04"
title: "扩展 export.mjs 三后端编排与 SKILL.md 多宿主调度文档"
depends_on: ["02", "03"]
---

# 04: 扩展 export.mjs 三后端编排与 SKILL.md 多宿主调度文档

## What to build

打通 `session-log` 的多宿主导出编排与调度入口，使三后端在导出包生成与 agent 调度文档层面形成一致的端到端体验：

- **三后端 Export Bundle 编排**：保持 `export.mjs` 显式 `<backend>` 第一参数（不引入 `auto` 探测），在注册表与帮助文案中补充 `antigravity`（别名 `antigravity`、`agy`）与 `codex`（别名 `codex`、`codex-cli`），与既有 `claude-code`（别名 `claude-code`、`claude`、`cc`）保持一致；导出 `transcript` 时三后端均默认启用 `--no-tools` 与 `--no-meta`，稳定输出 `<uuid8>-summary|transcript|user|tools|usage.md` 并正确透传 `--views` 与 `--include-current`。
- **导出测试覆盖**：在既有 CLI 测试套件中补充针对三后端及别名的 **Export Bundle** 编排测试，验证五视图产物、幂等覆写以及 `--views` / `--include-current` 透传。
- **SKILL.md 多宿主调度契约**：
  - 在 Dispatch 规则中明确：**Locator** 为 `current`、未点名宿主且未提供路径时，结合当前运行宿主身份与环境变量（`ANTIGRAVITY_CONVERSATION_ID` / `CLAUDE_CODE_SESSION_ID` / `CODEX_THREAD_ID`）直接路由到对应 **Backend**，仅在无法唯一确定时询问用户。
  - 在 `Backends` 节补齐 `antigravity` 与 `codex` 条目（调用命令、存储路径模式、文件头识别特征、规范名与别名、定位器回退策略、格式与单文件分叉边界说明）。
  - 补充跨宿主只读沙箱提示：在受限沙箱中访问其他会话或其他宿主日志目录可能触发权限拦截，需由用户授权沙箱外执行，且严禁向任何宿主会话目录写入文件。
  - 保持 `SKILL.md` 零扩展纯 Open Spec 形态（不添加 `disable-model-invocation` 或 `agents/openai.yaml`）。

## References

- [Spec](../spec.md)
- [session-log GLOSSARY](../../docs/domains/session-log/GLOSSARY.md)
- [session-log ADR-0001](../../docs/domains/session-log/adr/0001-shared-lib-with-per-backend-entrypoints.md)
- [Global ADR-0002](../../docs/adr/0002-multi-host-explicit-invocation-policy.md)

## Acceptance criteria

- [ ] `export.mjs` 支持 `claude-code`、`antigravity`、`codex` 及其全部规范别名，能稳定生成五视图 **Export Bundle**，且 `transcript` 视图默认启用 `--no-tools` 与 `--no-meta`。
- [ ] `export.mjs` 保持显式 `<backend>` 参数契约，正确透传 `--views` 与 `--include-current`，未知后端时给出包含三后端名称的错误提示。
- [ ] `SKILL.md` 完整记录多宿主 `current` 自动调度规则、三后端条目与跨宿主沙箱只读提示，且与脚本实际参数、别名、定位和导出行为一致；未引入任何宿主私有硬拦截扩展。
- [ ] 运行 `node skills/session-log/tests/run.mjs`（含三后端导出测试）与 `node scripts/check-triggers.mjs` 均全部通过。
