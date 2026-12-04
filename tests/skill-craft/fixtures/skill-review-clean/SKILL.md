---
name: skill-review-clean
description: >-
  将指定的 Obsidian 项目笔记整理为单页周报（进展、风险、下周计划）。仅在用户显式要求生成或修订周报时使用；
  不负责日级总结、闪卡生成或一般笔记编辑。
---

# skill-review-clean

用于测试 Review 模式**克制原则**的干净夹具：除 `tests/` 辅助目录（Info）外不包含其他已知问题。

## 工作流

1. 读取用户指定的笔记目录与时间范围。
2. 按「进展 / 风险 / 下周计划」三段归纳。
3. 输出周报草稿并等待用户确认，确认后才落盘。

输出格式细节仅在需要核对时读取 [references/usage.md](references/usage.md)。
