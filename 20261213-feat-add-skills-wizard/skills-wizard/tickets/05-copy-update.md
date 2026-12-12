---
id: "05"
title: "副本过期检测与一键刷新"
depends_on: ["04"]
---
# 05: 副本过期检测与一键刷新

## What to build

用户通过 status 查看各托管副本是否落后于本地源仓库，再用 update 一次刷新选定作用域内各宿主的过期副本。

## References

- [Spec](../spec.md)
- [术语表](../../../docs/domains/skills-wizard/GLOSSARY.md)
- [分发与 CLI 边界 ADR](../../../docs/domains/skills-wizard/adr/0001-local-clone-distribution-and-cli-boundary.md)

## Acceptance criteria

- [x] 新复制的 skill 显示 up-to-date。根据 sourceCommit 与当前本地源中对应 skill 的变化判断过期，提交该 skill 的变更后显示 outdated，仅其他 skill 变化时仍显示 up-to-date。
- [x] update 支持 --target、--scope project|global 和 --yes。完成后过期副本内容与当前源一致，来源提交和复制时间已更新，status 恢复为 up-to-date。
- [x] 最新副本、链接、断链、未托管目录及目标中其他无关内容均不变。再次刷新无更新项时不重写副本或标记。
- [x] 用 node:test 在离线临时 Git 仓库中构造多个提交与混合宿主条目，验证过期判断、批量更新、作用域隔离及重复运行。
