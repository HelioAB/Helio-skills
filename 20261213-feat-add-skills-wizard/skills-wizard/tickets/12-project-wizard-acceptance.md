---
id: "12"
title: "验收项目级向导并同步使用说明"
depends_on: ["08", "09", "10", "11"]
---

# 12: 验收项目级向导并同步使用说明

## What to build

在隔离的真实终端中复现用户从首次安装、跨分类增选到批量卸载的完整流程。让使用说明、规格和本轮验收记录与实际交互一致。

## References

- [术语表](../../../docs/domains/skills-wizard/GLOSSARY.md)
- [ADR-0004](../../../docs/domains/skills-wizard/adr/0004-project-only-distribution.md)
- [ADR-0005](../../../docs/domains/skills-wizard/adr/0005-shared-selection-and-installation-modes.md)

## Acceptance criteria

- [x] 运行 npm test 并记录结果。在临时源仓库、目标项目和隔离 HOME 中使用真实 TTY 或 PTY，记录平台、运行时、退出码及未实测范围。
- [x] 从空项目进入通用效率，再跨分类选择工程开发。检查三态、中文对齐、分类内撤销、返回与光标位置，完成双宿主链接安装并用 status 核对。
- [x] 准备两宿主安装方式不同且部分缺失的项目，分别验证默认补齐和主动统一。通过取消勾选批量移除副本，先拒绝再接受，核对确认次数、本地修改、源文件及 Git 忽略规则。
- [x] 走查项目内自定义目录、越界拒绝、非托管冲突、过期副本更新和 Ctrl+C。核对快捷命令结果，确认未误改其他宿主或用户全局目录。
- [x] 同步 README、当前 Spec 与 CHANGELOG，说明全局注册命令与项目级分发的区别、旧参数迁移、分类按键、安装方式范围及卸载入口。追加 QA 实测结果，保留既有验收历史。
