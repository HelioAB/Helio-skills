---
id: "03"
title: "实现 git 身份门禁与项目侧 Git/Agent 骨架初始化"
depends_on: []
---

# 03: 实现 git 身份门禁与项目侧 Git/Agent 骨架初始化

## What to build

在目标项目目录中提供纯本地、幂等的项目侧初始化能力，涵盖 **git 身份门禁**、**Git 环境**、项目侧 **Agent 前置环境** 与首次提交：

1. **git 身份门禁**：在改动任何文件之前检测当前有效的 `user.name` 与 `user.email`（覆盖任意 git 配置层级与环境变量）。任一缺失时以非零状态退出，提示用户设置身份后重新运行；门禁只做检测与提示，不写入任何 git 身份或全局 git 配置。
2. **Git 环境**：
   - 目标目录不是 Git 仓库时执行 `git init` 且默认分支为 `main`；已是 Git 仓库时沿用，不重建也不改动已有分支。
   - `.gitignore` 不存在时一次性写入内置通用模板（覆盖 macOS、IDE、Python、Node、venv 超集，包含 `.agents/skills/`、`tmp/`、`temp/`，不包含 `.scratch/`）；已存在时沿用，不合并。
   - 默认不配置任何远端、无任何远端副作用；提供可选参数 `--remote <url>`，仅执行 `git remote add`（已有远端或重跑时保持安全幂等）。
3. **Agent 前置环境（项目侧）**：
   - `AGENTS.md` 不存在时生成空文件；已存在时沿用，不写入任何内容。
   - `.agents/skills/` 不存在时创建空目录（`.agents/` 仅在缺失时创建）；不负责创建或校验 skill 软链。
4. **首次提交**：
   - 自动创建一个首次提交，仅包含本次生成的**骨架文件**（`.gitignore`、`AGENTS.md`），被忽略的 `.agents/skills/` 不进入提交。
   - 提供 `--no-commit` 参数跳过首次提交。
   - 仓库已有提交历史或重跑时不创建新的提交。
5. 支持 `--dry-run`（只预览、不落盘）与 `--json`（结构化输出），保留跨平台兼容并在隔离测试环境中以临时 `HOME` 和临时目录补齐子进程端到端测试。

## References

- [Spec](../spec.md)
- [init-agent-workspace 术语表](../../../docs/domains/init-agent-workspace/GLOSSARY.md)

## Acceptance criteria

- [ ] 无有效 git 身份（`user.name` 或 `user.email` 缺失）时以非零状态退出，给出设置提示，且目标目录与用户配置中没有任何文件被创建或修改
- [ ] 有有效 git 身份时，在空目录运行后得到默认分支为 `main` 的 Git 仓库、内置通用 `.gitignore`、空 `AGENTS.md`、空 `.agents/skills/` 目录，以及只含**骨架文件**（`.gitignore`、`AGENTS.md`）的首次提交
- [ ] `.agents/skills/`、`tmp/`、`temp/` 被通用 `.gitignore` 忽略，`.scratch/` 不被忽略；默认无任何远端配置
- [ ] 已有 Git 仓库、分支、`.gitignore`、`AGENTS.md` 或已有提交历史时均原样沿用；重复运行不产生新文件覆盖或重复提交
- [ ] `--no-commit` 跳过首次提交；`--remote <url>` 仅添加远端而不触发推送等远端副作用；`--dry-run` 不改动磁盘；`--json` 输出结构化结果
- [ ] 隔离测试环境中新增的 git 身份门禁与项目侧初始化端到端测试覆盖上述全部场景并运行通过
