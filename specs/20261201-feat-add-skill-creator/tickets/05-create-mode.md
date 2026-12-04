---
id: "05"
title: "Create 模式工作流与 grill-x 衔接护栏"
depends_on: ["03"]
---

# 05: Create 模式工作流与 grill-x 衔接护栏

## What to build

为 `skill-craft` 接入端到端的 **Create 模式**（确认精简结构方案后再落盘），打通入口路由、与 `grill-x` 的职责衔接护栏、结构方案 **确认门禁** 与落盘自检闭环：

- **入口路由接入**：在 `SKILL.md` 路由表中接入 `/skill-craft create <目标/规格>` 及新建/开发类意图，明确按需加载 **Create 模式** 流程与 **量表**（遇 **单端扩展** 讨论时条件加载兼容性速查）。
- **与 `grill-x` 的三档衔接护栏**：严格遵守不做多轮需求访谈的边界——清晰输入（规格文档、共识摘要、明确需求或当前对话既有流程）直接进入结构规划；仅当缺失直接影响落盘的关键工程参数（目标落盘路径、触发正负边界、脚本 vs 散文分工）时合并为一次最小定向确认；遇重大业务模糊（如仅一句话笼统需求）时暂停落盘并建议先运行 `/grill-x` 收敛需求。
- **精简结构方案确认门禁**：写入任何文件前输出紧凑方案供用户确认，包含显式建议的目标落盘路径（不硬编码宿主仓库私有目录）、遵守收益门槛的目录与文件分工（短小单一职责优先单文件）、纯 **Open Spec** 的 `name`/`description` 草案、核心工作流骨架与自由度选择；仅在用户要求或触发边界有争议时按需提供 3–5 个正负触发样例。
- **直接落盘与闭环自检**：用户确认后直接按规范写入文件（不依赖脚手架初始化脚本，不默认生成单端扩展元数据）；若包含可执行脚本须实跑验证；最后对新建 skill 目录运行 **静态检查** 并汇报自检结果。

## References

- [Spec](../spec.md)
- [GLOSSARY](../../../docs/domains/skill-craft/GLOSSARY.md)
- [ADR-0001](../../../docs/domains/skill-craft/adr/0001-skill-craft-scope-boundary.md)
- [ADR-0002](../../../docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md)

## Acceptance criteria

- [ ] `SKILL.md` 正确路由 **Create 模式** 并写明其参考文档读取条件，更新后正文仍保持 `< 150` 行。
- [ ] **Create 模式** 参考文档明确落地与 `grill-x` 的三档衔接护栏、精简结构方案确认门禁、按需正负触发样例规则、不硬编码宿主目录且不默认输出单端扩展的纯 **Open Spec** 约束，以及脚本实跑与静态自检收尾。
- [ ] 若 **Create 模式** 参考文档超过 `100` 行，顶部具备 TOC；仅被 `SKILL.md` 一层直接引用，不与其他 `references/` 文件互相链接。
- [ ] 对 `drafts/skill-craft` 运行静态检查脚本自检通过：`Blocker = 0`、`Major = 0`、`Minor = 0`，仅如实输出 `tests/` 的 `Info` 提示。
