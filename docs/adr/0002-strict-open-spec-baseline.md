---
status: accepted
---

# 以纯 Open Spec 为唯一规范基准（忽略宿主仓库私有例外）

本仓库 `AGENTS.md` 允许在 skill 目录内保留 `tests/` 测试夹具，而 `.claude/skills/` 与 `.agents/skills/` 又分别支持 Claude Code frontmatter 扩展与 OpenAI Codex 的 `agents/openai.yaml`。我们决定让 `skill-craft` 严格以跨平台 Agent Skills Open Spec 为唯一规范基准，不读取目标仓库 `AGENTS.md` 开设目录白名单，也不默认产出任何单端扩展元数据，以换取安装到任意仓库时的完全可移植性与规则一致性。

## Considered Options

- **通用核心 + 读取目标仓库 `AGENTS.md` 豁免**：在本仓库体验零提示，但使静态检查与语义规则依赖宿主仓库私有文档格式。
- **Claude Code 优先或双端扩展全量维护**：原生宿主特性更强，但破坏纯 Open Spec 兼容性或增加双份元数据同步负担。

## Consequences

- 静态检查对非 Open Spec 项采用分层分级：明确反模式文档（如 `README.md`、`CHANGELOG.md`）报 `Major`，其他未知目录/文件（如本仓库的 `tests/` 或 Codex 的 `agents/openai.yaml`）及单端 frontmatter 扩展仅报 `Info` 提示而非阻断。
- `skill-craft` 自身的“仅显式调用”约束仅通过 `description` 文案表达，不写入 `disable-model-invocation` 等单端字段，确保自身零告警通过纯 Open Spec 检查。
