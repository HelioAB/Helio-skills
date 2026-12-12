---
id: "06"
title: "Git 忽略规则托管"
depends_on: ["03"]
---
# 06: Git 忽略规则托管

## What to build

项目级用户可将实际挂载的 skill 路径加入 Git 本地排除文件或项目 .gitignore，也可跳过。同步和卸载时仅维护向导拥有的规则。

## References

- [Spec](../spec.md)
- [术语表](../../../docs/domains/skills-wizard/GLOSSARY.md)
- [分发与 CLI 边界 ADR](../../../docs/domains/skills-wizard/adr/0001-local-clone-distribution-and-cli-boundary.md)

## Acceptance criteria

- [x] 普通 Git 仓库和 linked worktree 均能定位有效的 Git 忽略文件，默认推荐 .git/info/exclude，可另选 .gitignore。非 Git 目标、全局作用域或选择跳过时不写入。
- [x] 托管区块以成对的 helio-skills 起止注释标识，只列出本工具实际挂载的项目相对路径，不忽略整个宿主目录或非托管项。用 Git 检查所选路径确实被忽略。
- [x] 重复同步不重复添加区块或规则。部分卸载仅移除对应规则，全部卸载后清除区块，区块外用户原有内容逐字节保持不变。
- [x] 用 node:test 和离线临时 Git 仓库及 worktree 覆盖两种写入位置、跳过、重复同步、部分与全部卸载，验证原有规则不受影响。
