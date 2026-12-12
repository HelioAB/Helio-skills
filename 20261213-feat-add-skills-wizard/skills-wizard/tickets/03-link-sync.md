---
id: "03"
title: "跨平台链接安装与安全卸载"
depends_on: ["01", "02"]
---
# 03: 跨平台链接安装与安全卸载

## What to build

用户按分类将本地 skill 链接到选定宿主目录，重复同步时保留正确链接，并能安全卸载指定链接。快捷安装与后续交互同步遵守相同的冲突保护规则。

## References

- [Spec](../spec.md)
- [术语表](../../../docs/domains/skills-wizard/GLOSSARY.md)
- [分发与 CLI 边界 ADR](../../../docs/domains/skills-wizard/adr/0001-local-clone-distribution-and-cli-boundary.md)
- [分类清单 ADR](../../../docs/adr/0003-external-skill-catalog.md)

## Acceptance criteria

- [x] 支持 --target、--scope、--category <id,...>、--mode link 和 --yes 的组合。默认项目级、双宿主、链接模式，多分类或 all 每个宿主每项只安装一次。
- [x] macOS/Linux 创建 dir symlink，Windows 创建 junction。status 能识别结果，重跑跳过已指向对应源的链接。源文件变更直接可见，不修改文件权限。
- [x] 同步取消选择或卸载仅移除对应链接，Windows 下 unlink 失败时可用 rmdir 移除 junction。不得递归进入链接目标，其他安装项保持完好。
- [x] 外部链接及无来源标记的真实目录默认拒绝覆盖或删除，--yes 只能跳过常规确认。只有针对冲突项显式确认才可处理，移除外部链接不影响其目标。
- [x] 用 node:test 在离线临时目录覆盖当前平台创建、重跑、冲突拒绝与卸载，核对源和外部目标的原始文件均完好。
