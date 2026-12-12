---
id: "04"
title: "托管复制与安装模式切换"
depends_on: ["03"]
---
# 04: 托管复制与安装模式切换

## What to build

用户通过 --mode copy 安装独立的托管副本，也可在同名链接与副本之间切换。副本内的编辑只影响目标项目。

## References

- [Spec](../spec.md)
- [术语表](../../../docs/domains/skills-wizard/GLOSSARY.md)
- [分发与 CLI 边界 ADR](../../../docs/domains/skills-wizard/adr/0001-local-clone-distribution-and-cli-boundary.md)

## Acceptance criteria

- [x] 复制完整 skill 目录，在副本根写入 .helio-origin.json，包含 managedBy、sourceRepo、skill、复制时源仓库 Git SHA 对应的 sourceCommit 及 copiedAt。status 识别为托管副本。
- [x] 从 Link 切到 Copy 时先安全移除链接，来源标记不会写回源目录。切回 Link 后目标重新指向对应源，源内容始终完好。
- [x] 同步取消勾选托管副本时必须二次确认，拒绝或缺少确认时保留副本，--yes 不代替该确认。确认卸载只影响所选副本。
- [x] 真实目录缺少来源标记或链接指向外部时，默认保护该项，--yes 不得绕过显式冲突确认。
- [x] 用 node:test 和离线临时 Git 仓库验证复制完整性、标记值、编辑隔离、双向切换、拒绝与确认删除以及非托管冲突。
