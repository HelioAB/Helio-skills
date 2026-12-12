---
status: accepted
---

# 本地克隆双模分发、`cli/` 职责边界与轻量 TUI 依赖

本仓库需要一套覆盖 macOS、Windows 与 Linux 的跨项目 skill 分发向导，同时兼顾“一次 `git pull` 全设备同步”与“隔离项目不回写源仓库”。我们决定采用本地克隆仓库 + 默认链接（POSIX `dir` symlink / Windows `junction`）+ 可选托管复制（副本目录内写入 `.helio-origin.json` 以支持过期检测、一键刷新与非托管目录冲突保护）的双模分发架构，默认作用域锁定为项目级（用户全局级仅显式切换）；代码层面保留 `scripts/link-skill.mjs` 专用于仓库内部 worktree 调试，将新向导独立置于 `cli/` 并通过根目录 `package.json` 的 `bin`（`npm link`）暴露全局命令，同时刻意引入轻量 TUI 库（如 `@clack/prompts`）替代手写零依赖 raw-mode ANSI，以保障跨平台复选框与中文终端兼容性。

> [ADR-0004](0004-project-only-distribution.md) 已取代上文关于显式切换到用户全局级的决定。其余决定继续有效。

## Considered Options

- **`npx` 远程拉取并复制**：新设备零前置克隆、天然无回写，但失去本地 `git pull` 一键全机同步能力，每次更新需逐项目重新执行。
- **纯链接 + 修改源目录文件权限模拟“只读链接”**：OS 级 symlink 与 Windows junction 均无链接自身只读属性，对源目录设只读会反向阻塞 `Helio-skills` 本地开发与 `git pull`。
- **合并改造 `scripts/link-skill.mjs` 并维持全仓库零依赖**：减少一套链接脚本且零 `node_modules`，但会把内部 worktree 调试与跨项目分发耦合，且手写跨平台 Windows/POSIX + 中文多选 TUI 的兼容与维护成本过高。

## Consequences

- `scripts/` 下既有脚本继续维持零依赖 Node >= 18 基线，仅 `cli/` 依赖 `package.json` 中的轻量 TUI 库；新设备克隆本仓库后需执行一次 `npm install`（及可选 `npm link`），且 `.gitignore` 需确保忽略 `node_modules/`。
- `scripts/link-skill.mjs` 与 `cli/` 长期保持职责分离，后续维护不应强行合并两者。
- 链接模式在目标项目内的编辑会直接作用于本地 `Helio-skills` 源仓库，向导界面须明示该行为并引导有隔离诉求的项目切换为托管复制模式。
