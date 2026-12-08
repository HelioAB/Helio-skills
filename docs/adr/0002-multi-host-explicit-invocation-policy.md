---
status: accepted
---

# 多宿主显式触发与分级硬拦截策略

本仓库的个人 skill 同时运行在多种 coding agent（如 Claude Code、Codex、Antigravity、zcode、DeepSeek harness 等），各宿主对显式调用前缀（多数为 `/<name>`，Codex 为 `$<name>`）及非标扩展字段的支持不一。我们决定全仓库所有 skill 均采用**仅显式手动触发**，在 `description` 中统一使用宿主无关的按名表述并举双端示例（如 `/<name>` 或 `$<name>`），正文跨 skill 引用统一使用无前缀名；在拦截层级上，以纯 Open Spec 软约束为默认基准，仅对误触发代价高（会劫持多轮交互、启动后台 agent 或直接写仓库文件）的高风险 skill（`grill-x`、`to-spec`、`to-tickets`、`research`）额外配置 Claude Code `disable-model-invocation: true` 与 Codex `agents/openai.yaml`（`policy.allow_implicit_invocation: false`）双端硬拦截，其余 skill（`skill-craft`、`flashcard-extract`、`session-log`）保持零扩展纯 Open Spec 形态。

## Considered Options

- **全仓库彻底纯 Open Spec（不保留任何单端硬拦截）**：跨任意新宿主零兼容负担，但高干扰/写盘类 skill 在 Claude Code 与 Codex 上失去运行时硬拦截，全靠模型遵守 `description`。
- **所有手动 skill 统一补齐双端硬拦截**：在 Claude Code 与 Codex 上绝对零误触发，但每个 skill 都要维护双份宿主扩展，增加多宿主兼容风险，也与 `skill-craft` 自身保持零告警纯 Open Spec 的约束冲突。

## Consequences

- 仓库内“部分 skill 含 `disable-model-invocation` + `agents/openai.yaml`、部分不含”是刻意为之的分级结果，而非配置遗漏；后续新增或审查 skill 时不应擅自拉平为全有或全无。
- 新增高风险 skill 时按同样标准评估是否补齐双端硬拦截；低风险 skill 默认仅靠按名 `description` 软约束即可。
- 既有 `docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md` 保持有效且无需修改。
