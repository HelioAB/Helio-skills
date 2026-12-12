---
id: "02"
title: "CLI 入口与目标环境状态检查"
depends_on: []
---
# 02: CLI 入口与目标环境状态检查

## What to build

用户从任意项目运行 helio-skills status，无需安装任何 skill 即可只读查看各宿主目录。分发源始终是提供命令的本地克隆，目标由调用位置、作用域和目标参数决定。

## References

- [Spec](../spec.md)
- [术语表](../../../docs/domains/skills-wizard/GLOSSARY.md)
- [分发与 CLI 边界 ADR](../../../docs/domains/skills-wizard/adr/0001-local-clone-distribution-and-cli-boundary.md)

## Acceptance criteria

- [x] 根包采用 ESM 和 Node >= 18，npm install 后可直接用 node 运行 cli/ 入口，npm link 后从其他项目调用全局命令得到相同结果。轻量 TUI 依赖限于新 CLI，node_modules/ 已忽略，内部 link-skill.mjs 保持不变且无需新增依赖。
- [x] 默认检查当前项目的 .agents/skills 和 .claude/skills。--target <dir> 指定项目根，--scope project 保持项目级，仅显式 --scope global 使用用户主目录。
- [x] 按宿主分别列出指向当前源的链接、断链、带有效 .helio-origin.json 的托管副本、外部链接和未托管真实目录，能区分未托管条目与本仓库安装项。
- [x] 用 node:test 在隔离的临时项目与模拟主目录验证作用域、分类和缺失宿主目录。查询前后文件与链接不变，缺失目录不会被创建。
