---
id: "02"
title: "全量英文化 references/ 参考文档并同步页内目录锚点"
depends_on: []
---

# 02: 全量英文化 references/ 参考文档并同步页内目录锚点

## What to build

将 `skill-craft` 的全部 5 份参考文档（覆盖 **Create 模式**、**Refine 模式**、**Review 模式**、8 维**量表**与跨平台可移植性口径）改写为自然、准确的英文技术文档，确保使用 `skill-craft` 时模型读取到的全部操作规程、报告模板、触发样例指引、四级**严重级别**定义与**确认门禁**要求均为英文且语义与原版完全等价。

同步重写全部含目录文档中的页内 `#anchor` 链接，使每一条目录跳转均与新的英文标题严格匹配。对*其他*目标 skill 的设计、校验与产出规则仍严格保持纯 **Open Spec** 基准，不因 `skill-craft` 自身升级而放宽或默认向目标 skill 产出**单端扩展**。

## References

- [Spec](../spec.md)
- [skill-craft 术语表](../../../docs/domains/skill-craft/GLOSSARY.md)
- [ADR-0002: 以纯 Open Spec 为唯一规范基准](../../../docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md)

## Acceptance criteria

- [ ] `skills/skill-craft/references/` 下全部 5 份参考文档已完整英文化，无残留中文文案，且保留原有章节结构、模板骨架、8 维**量表**边界、四级**严重级别**与**确认门禁**规则。
- [ ] 对目标 skill 的规则口径保持纯 **Open Spec** 基准不变（不默认向目标 skill 产出**单端扩展**）。
- [ ] 4 份含目录的参考文档中全部 19 处页内 `#anchor` 链接均与新的英文标题严格匹配，无断链或失效锚点。
- [ ] 运行 `node skills/skill-craft/scripts/check_skill.mjs skills/skill-craft --json` 返回 `passed: true`，`Blocker`/`Major`/`Minor` 均为 `0`。
