---
id: "02"
title: "静态检查正文预算、链接完整性与渐进式披露校验"
depends_on: ["01"]
---

# 02: 静态检查正文预算、链接完整性与渐进式披露校验

## What to build

在已有静态检查 CLI 基础上补齐正文预算统计、相对链接/路径完整性与渐进式披露规则，使 **静态检查** 工具链达到完整可用状态，并通过回归夹具与仓库真实 skills 实测验证：

- **指标统计与正文预算校验**：准确采集 `SKILL.md` 总行数、正文行数、粗估 token 数以及 `references/`、`scripts/`、`assets/` 文件计数并输出到报告与 `--json` 指标中；按阈值触发告警（正文 `301–499` 行报 `Minor`，`>= 500` 行报 `Major`；粗估 token `>= 5,000` 报 `Major`）。
- **链接与路径完整性校验**：扫描 `SKILL.md` 与 `references/**/*.md` 中的相对 Markdown 链接与反引号相对路径，自动跳过围栏代码块及 `http(s)://`、`mailto:`、`#anchor`；目标不存在时报 `Blocker`，相对路径出现 Windows 反斜杠 `\` 时报 `Major`（同样跳过围栏代码块，避免误报）。
- **渐进式披露规则校验**：检查 `references/` 一层引用深度（`references/` 内文件链接到其他 `references/` 文件报 `Major`）、孤儿 `references/` 文件（未被 `SKILL.md` 直接引用报 `Major`）、未被 `SKILL.md` 直接提及的 `scripts/` 或 `assets/` 资源（仅报 `Info`，避免误伤内部模块），以及超过 `100` 行的参考文件前部（前 40 行）缺少目录/章节导航（报 `Minor`）。
- **回归夹具与真实仓库实测**：扩充零依赖回归测试覆盖链接/代码块隔离与全部渐进式披露边界场景，并对仓库内既有 skills 跑通实测，确认无解析报错且非标准辅助目录与单端扩展归类准确。

## References

- [Spec](../spec.md)
- [GLOSSARY](../../../docs/domains/skill-craft/GLOSSARY.md)
- [ADR-0002](../../../docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md)

## Acceptance criteria

- [ ] `--json` 与人类可读输出完整包含 `SKILL.md` 总行数、正文行数、粗估 token 数及 `references`/`scripts`/`assets` 文件计数，正文行数与 token 阈值准确触发对应 **严重级别**。
- [ ] 相对链接断链报 `Blocker`、相对路径含 Windows 反斜杠报 `Major`，且围栏代码块内的示例链接/反斜杠及外链、锚点不产生误报。
- [ ] `references/` 二层嵌套引用报 `Major`、孤儿 `references/` 文件报 `Major`、未直接提及的 `scripts/` 或 `assets/` 文件仅报 `Info`、超过 `100` 行且前部无目录导航的参考文件报 `Minor`。
- [ ] 自动化回归测试套件零依赖运行全部通过，覆盖规格第 8.1 节全部 7 类场景。
- [ ] 对仓库既有 skills（覆盖 `skills/grill-x`、`skills/flashcard-extract`、`skills/research`、`skills/session-log` 及现有其他 skill）执行静态检查均无解析报错，且 `skills/session-log/tests/` 与 `skills/to-spec/agents/` 等非标准辅助目录均正确归类为 `Info`。
