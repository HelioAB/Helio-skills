---
id: "08"
title: "将查看与变更限定在目标项目内"
depends_on: ["07"]
---

# 08: 将查看与变更限定在目标项目内

## What to build

用户从项目目录启动向导后，选择操作即可选择宿主目录。快捷命令仍可指定目标项目。全局注册命令的方式保持可用。

## References

- [术语表](../../../docs/domains/skills-wizard/GLOSSARY.md)
- [ADR-0004](../../../docs/domains/skills-wizard/adr/0004-project-only-distribution.md)

## Acceptance criteria

- [x] 查看状态、安装或调整、更新独立副本均跳过安装位置选择。显示目标项目路径，默认勾选 `.agents/skills` 和 `.claude/skills`，可单选或自定义。
- [x] 快捷命令默认使用当前目录，`--target` 可指定其他项目。移除 `--scope` 参数，对旧的 global 和 project 用法明确报错，避免静默改用当前目录。
- [x] 相对路径以目标项目为基准，允许项目内的绝对路径。对绝对路径、父目录引用、软链接或 junction 导致的越界，在扫描和写入前拒绝，包括经已有祖先目录指向项目外的待建目录。
- [x] 项目内的托管链接仍能指向项目外的源仓库。卸载只移除链接入口，源文件保持完整。
- [x] 在隔离项目中用自动化测试覆盖状态、安装、更新和快捷卸载。越界时不列出外部内容，不修改外部目录或 Git 忽略规则。
