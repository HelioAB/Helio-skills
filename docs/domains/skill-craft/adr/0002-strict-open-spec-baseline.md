---
status: accepted
---

# 以纯 Open Spec 为唯一规范基准（忽略宿主仓库私有例外）

本仓库 `AGENTS.md` 允许在 skill 目录内保留 `tests/` 测试夹具，而 `.claude/skills/` 与 `.agents/skills/` 又分别支持 Claude Code frontmatter 扩展与 OpenAI Codex 的 `agents/openai.yaml`。我们决定让 `skill-craft` 严格以跨平台 Agent Skills Open Spec 为唯一规范基准，不读取目标仓库 `AGENTS.md` 开设目录白名单，也不默认产出任何单端扩展元数据，以换取安装到任意仓库时的完全可移植性与规则一致性。

## Considered Options

- **通用核心 + 读取目标仓库 `AGENTS.md` 豁免**：在本仓库体验零提示，但使静态检查与语义规则依赖宿主仓库私有文档格式。
- **Claude Code 优先或双端扩展全量维护**：原生宿主特性更强，但破坏纯 Open Spec 兼容性或增加双份元数据同步负担。

## Consequences

- 面向其他目标 skill 的校验与产出严格保持纯 **Open Spec** 基准：**静态检查**对非 **Open Spec** 项采用分层分级——明确反模式文档（如 `README.md`、`CHANGELOG.md`）报 `Major`，其他未知目录/文件（如本仓库的 `tests/` 或 Codex 的 `agents/openai.yaml`）及**单端扩展** frontmatter 字段仅报 `Info` 提示而非阻断；新建或改进目标 skill 时不默认产出任何**单端扩展**元数据。
- 面向 `skill-craft` 自身：因仅依赖 `description` 软约束在实际执行 `/to-spec` 等相邻工作流时仍发生隐式误触发（参见 `docs/adr/0002-multi-host-explicit-invocation-policy.md`），`skill-craft` 自身启用双端硬拦截（`disable-model-invocation: true` 与 `agents/openai.yaml` 中 `policy.allow_implicit_invocation: false`）；对 `skill-craft` 自身运行**静态检查**时通过门禁（`Blocker`/`Major`/`Minor` 均为 `0`），并携带预期的 `Info` 提示（`tests/`、`disable-model-invocation`、`agents/`）。
