---
id: "11"
title: "合并卸载入口与整批变更确认"
depends_on: ["07"]
---

# 11: 合并卸载入口与整批变更确认

## What to build

用户通过“安装或调整 skill”取消勾选来卸载。向导在写入前一次展示所有变更和副本风险，用户对整批操作做一次决定。

## References

- [术语表](../../../docs/domains/skills-wizard/GLOSSARY.md)
- [ADR-0005](../../../docs/domains/skills-wizard/adr/0005-shared-selection-and-installation-modes.md)
- [ADR-0003](../../../docs/domains/skills-wizard/adr/0003-copy-freshness-and-working-tree-content.md)

## Acceptance criteria

- [x] 主菜单只提供查看状态、安装或调整 skill、更新独立副本和退出。快捷命令 uninstall 继续可用。
- [x] 在适用的 Git 项目中先选择本地 exclude、共享 .gitignore 或跳过。预览列出目标项目、宿主、变更类型与名称。完全相同的变更可合并宿主，不同的变更分开展示。不列未变项，安装和忽略规则都无变化时不确认。
- [x] 删除副本、将副本转为链接或更新副本时，在确认前提示受影响的副本数量和本地修改丢失风险。版本显示“最新”的副本同样提示。移除链接只删除入口。
- [x] 同名非托管目录、外部链接、断链及普通文件保持原样，提示冲突路径，预览不将其列作可执行变更。执行前复查目标，发现与预览不符时停止相关写入。
- [x] 自动化验证双宿主批量移除四个副本时只确认一次，默认选否。拒绝或返回不写入安装项和忽略规则，接受后不逐项追问，结果与预览一致。
- [x] 验证更新独立副本仍只刷新可更新项，跳过版本未知项。回归检查源仓库保护、替换失败回滚及托管忽略区块的增删。
