---
status: accepted
---

# 由所选工作树决定可分发的 Skill 范围

为了在真实项目中验证尚未合入 main 的新 Skill，向导允许从所选工作树的 `skills/` 安装已升格的 Skill，即使 main 中没有同名项。`drafts/` 中的草稿不参与分发。

分类关系仍以[外置分类清单](../../../adr/0003-external-skill-catalog.md)为准。所选工作树有 `catalog.json` 时使用并校验自己的清单，校验失败时停止。为兼容引入清单前的历史工作树，缺少清单时平铺展示有效的 Skill 目录，不借用 main 的分类。

## Consequences

历史工作树可能提供 main 已移除的 Skill。main 缺少同名项时，向导提示无法切回并保留原安装，用户仍可显式卸载或切换到提供该项的其他工作树。
