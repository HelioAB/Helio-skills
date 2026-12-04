---
id: "03"
title: "skill-craft 核心入口、量表与只读 Review 模式"
depends_on: ["02"]
---

# 03: skill-craft 核心入口、量表与只读 Review 模式

## What to build

交付最小完整可用的 `skill-craft` 元技能，建立轻量入口、共享规范与只读 **Review 模式** 端到端闭环，并使 `skill-craft` 自身作为渐进式披露与纯 **Open Spec** 的样板工程通过静态自检：

- **轻量入口与纯 Open Spec 契约**：编写中文 `SKILL.md`（正文 `< 150` 行），YAML frontmatter 严格仅含 `name` 与 `description`（仅通过 `description` 文案限定显式调用 `/skill-craft`，不写入任何 **单端扩展** 字段）；定义模式路由规则（明确支持 `/skill-craft review <path>`、审查类自然表述，以及仅给路径 `/skill-craft <path>` 时默认进入只读 **Review 模式**）、静态检查调用契约、条件加载规则与共享 **确认门禁** 约定。
- **8 维度量表（Rubric）**：在一层深度参考文档中沉淀 8 个正交审查与设计维度（规范与结构合规、链接与路径完整性、渐进式披露与上下文经济性、触发精准度、简洁性与表达精准度、自由度校准与确定性分工、反模式与跨平台卫生、轻量完成定义与可核验性），明确 **静态检查** 与语义审查分工、四级 **严重级别**（`Blocker`/`Major`/`Minor`/`Info`）、收益门槛（拒绝为拆分而拆分）与克制原则。
- **跨平台单端扩展速查**：提供条件加载参考文档，对照 Core **Open Spec**、Claude Code frontmatter 扩展与 OpenAI Codex `agents/openai.yaml` 的兼容性语义与审查处理口径（仅在检测到单端扩展时按需读取）。
- **只读 Review 模式工作流**：完整定义从静默运行 **静态检查**、按量表开展语义审查，到输出结构化只读报告（概览卡片、严格按 `Blocker > Major > Minor > Info` 排序且带位置/依据/现状/建议的问题列表、1–3 条做得好的地方、无实质问题则直接通过的克制原则）的全流程；支持按需生成 3–5 个正负触发样例，以及用户在同一会话中点名采纳建议后的直接范围修复与复跑回归对比。

## References

- [Spec](../spec.md)
- [GLOSSARY](../../../docs/domains/skill-craft/GLOSSARY.md)
- [ADR-0001](../../../docs/domains/skill-craft/adr/0001-skill-craft-scope-boundary.md)
- [ADR-0002](../../../docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md)

## Acceptance criteria

- [ ] `drafts/skill-craft/SKILL.md` 采用中文编写（保留规范英文专有名词），正文严格 `< 150` 行，frontmatter 仅含 `name` 与 `description` 且无任何 **单端扩展** 字段，所有文档与脚本路径统一使用正斜杠 `/`。
- [ ] **量表**、跨平台兼容性速查与 **Review 模式** 流程均以一层深度拆入 `references/` 且在 `SKILL.md` 中写明各自读取时机；所有超过 `100` 行的参考文件顶部均包含 TOC，不存在 `references/` 互相嵌套引用。
- [ ] **Review 模式** 明确坚持纯只读契约、结构化分级报告格式、克制原则、按需触发样例规则以及同会话点名采纳后的衔接修复与复跑对比流程，且不引入自动化评测流水线或宿主仓库私有约定。
- [ ] 对 `drafts/skill-craft` 运行静态检查脚本自检通过：`Blocker = 0`、`Major = 0`、`Minor = 0`，仅如实输出 `tests/` 的 `Info` 提示。
