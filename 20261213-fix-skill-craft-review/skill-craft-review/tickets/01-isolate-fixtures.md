---
id: "01"
title: "隔离随包测试夹具"
depends_on: []
---

# 01: 隔离随包测试夹具

## What to build

保留随包回归能力，让宿主在测试前、运行中和结束后都只能发现 skill-craft 的正式入口。

## References

- [Spec](../spec.md)
- [ADR-0002](../../../docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md)

## Acceptance criteria

- [x] 随包夹具以 SKILL.md.fixture 保存，在挂载目录外的独立临时副本中还原文件名。父目录名、相对引用和故意缺失的文件保持原样，成功和失败后均清理临时副本。
- [x] 运行期间及前后检查挂载目录，递归查找 SKILL.md 均只得到正式入口。原 14 项行为覆盖保留，仓库测试指南中的 drafts 路径改为已升格位置。
- [x] 新开 Codex 会话，逐一确认规格第 1 节列出的六个夹具名消失，显式调用 skill-craft 仍可用。
