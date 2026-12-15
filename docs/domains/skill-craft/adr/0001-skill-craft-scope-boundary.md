---
status: accepted
---

# 将 skill-craft 限定为 Create/Refine/Review 三合一边界

Anthropic 与 OpenAI 官方 `skill-creator` 分别内置了需求访谈与自动化评测/描述优化流水线，但本仓库已由 `grill-x` 负责需求澄清、由 `session-log` 负责事后会话复盘。我们决定将 `skill-craft` 严格收敛为 Create / Refine / Review 三合一轻量元技能，不含多轮需求访谈，也不内置多 subagent 盲评、HTML 审查面板或自动触发优化循环，以保持跨平台纯净与低维护成本。

## Considered Options

- **全生命周期一体化（含 Anthropic 式评测与触发自动优化）**：工程能力最全，但强耦合特定宿主 CLI 与浏览器服务端，与既有 `session-log` 重叠。
- **仅做 Create + Refine**：路由更简单，但缺少独立的只读审查模式，无法体检既有或第三方 skill。

## Consequences

- `skill-craft` 在 Create 模式接受清晰输入直接开工；仅在缺失关键 skill 工程参数时做最小确认，遇重大业务模糊则提出 1–3 个影响设计的问题，请用户直接补充背景。
- 仓库内的职责分工仅作为设计背景。运行指令只描述自身边界，不依赖或推荐其他 skill。
- 禁止未来维护者对照官方 `skill-creator` 往本 skill 内回填需求访谈循环或重型评测流水线。
