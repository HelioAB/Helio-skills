---
id: "04"
title: "Refine 模式工作流与确认门禁"
depends_on: ["03"]
---

# 04: Refine 模式工作流与确认门禁

## What to build

为 `skill-craft` 接入端到端的 **Refine 模式**（确认改动清单后再改），打通入口路由、定向诊断、**确认门禁**、最小必要实施与回归对比闭环：

- **入口路由接入**：在 `SKILL.md` 路由表中接入 `/skill-craft refine <path> [要求]` 及改进/重构/精简类意图，明确按需加载 **Refine 模式** 流程与 **量表**（遇 **单端扩展** 时条件加载兼容性速查）。
- **定向现状诊断**：先对目标 skill 执行 **静态检查**，结合用户指出的问题或实测反馈对照 8 维度 **量表** 定位根因，遵守收益门槛与克制原则，避免无收益措辞改写或顺带引入超出确认范围的改动。
- **改动清单确认门禁**：在修改任何文件前，输出最小必要改动清单（清晰列出待修改文件、改动摘要与对应依据/理由），等待用户显式确认范围。
- **受控实施与回归对比**：仅执行用户已确认的改动；若改动涉及脚本则执行实跑验证；修改完成后复跑 **静态检查**，汇报前后客观指标变化（如 `SKILL.md` 行数变化、告警与断链清零情况）。

## References

- [Spec](../spec.md)
- [GLOSSARY](../../../docs/domains/skill-craft/GLOSSARY.md)
- [ADR-0001](../../../docs/domains/skill-craft/adr/0001-skill-craft-scope-boundary.md)
- [ADR-0002](../../../docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md)

## Acceptance criteria

- [ ] `SKILL.md` 正确路由 **Refine 模式** 并写明其参考文档读取条件，更新后正文仍保持 `< 150` 行。
- [ ] **Refine 模式** 参考文档覆盖“静态检查 + 根因诊断 → 最小必要改动清单确认门禁 → 仅实施已确认改动 → 复跑静态检查并汇报前后指标对比”完整闭环，且不越界引入自动化评测循环或宿主仓库私有规则。
- [ ] 若 **Refine 模式** 参考文档超过 `100` 行，顶部具备 TOC；仅被 `SKILL.md` 一层直接引用，不与其他 `references/` 文件互相链接。
- [ ] 对 `drafts/skill-craft` 运行静态检查脚本自检通过：`Blocker = 0`、`Major = 0`、`Minor = 0`，仅如实输出 `tests/` 的 `Info` 提示。
