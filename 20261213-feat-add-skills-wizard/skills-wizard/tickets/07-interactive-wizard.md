---
id: "07"
title: "完整交互式向导与终端验收"
depends_on: ["05", "06"]
---
# 07: 完整交互式向导与终端验收

## What to build

用户在真实终端无参数运行 helio-skills，可完成同步安装、查看状态、刷新复制件和卸载。向导与快捷命令对同一目标产生一致结果。

## References

- [Spec](../spec.md)
- [术语表](../../../docs/domains/skills-wizard/GLOSSARY.md)
- [分发与 CLI 边界 ADR](../../../docs/domains/skills-wizard/adr/0001-local-clone-distribution-and-cli-boundary.md)

## Acceptance criteria

- [x] 默认项目级并勾选 .agents/skills 与 .claude/skills，可单选宿主、输入自定义目录或显式切换用户全局级。各操作只作用于选定目标。
- [x] 安装时先多选分类或 all，再按分类并集和当前安装状态去重预勾选单项。回车采用预设，重跑可增选安装或取消选择卸载。
- [x] 默认 Link，明确提示目标编辑会直接修改本地源仓库。Copy 明示独立且不回写。非托管项操作需显式确认，取消勾选托管副本需二次确认，拒绝时保留原内容。
- [x] 仅项目级有效 Git 目标展示忽略选项，默认推荐本地 exclude，可选择 .gitignore 或跳过。检查链接和复制两种模式下同步与卸载后的实际规则。
- [x] 在隔离环境用真实 TTY 走查四种操作、双宿主与自定义路径、全局切换、重跑微调、冲突拒绝和 Ctrl+C。记录中文渲染、正常完成与中断退出码及文件系统结果，并与 status 和 update 快捷命令核对。
