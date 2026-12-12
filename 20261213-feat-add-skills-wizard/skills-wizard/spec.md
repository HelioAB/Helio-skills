# Helio-skills 跨平台交互式分发与分类管理 Wizard

## Problem Statement

当前 `Helio-skills` 仓库已沉淀多个个人常用 skill，且 [scripts/link-skill.mjs](file:///Users/heli/MyWorkspace/03__Tools/Helio-skills/scripts/link-skill.mjs) 仅面向本仓库内部开发期的 worktree 沙盒调试。当用户在 macOS、Windows 或 Linux 设备的其他项目中复用这些 skill 时，存在以下痛点：

- 需要手动逐个创建指向 `.agents/skills` 与 `.claude/skills` 的软链接或 Windows junction，步骤重复且易出错。
- 缺少按场景分类（如工程开发、学习沉淀、通用效率、元技能）批量筛选的能力，无法根据不同项目用途快速组合挂载。
- 在链接模式下容易遗忘本机绝对路径链接的 Git 忽略配置，存在误提交到目标项目仓库的风险；而在需要隔离或防止目标项目误改源仓库的场景下，缺少带版本追踪的复制模式与更新闭环。

## Solution

在本地克隆执行 `npm install` 后，可用 `npm link` 全局注册 `helio-skills`，也可直接用 Node 运行 `cli/index.mjs`。命令从提供它的本地克隆读取清单与 skill。查看与分发只面向目标项目。

## User Stories

1. 我能在项目目录查看两个默认宿主或自定义宿主的安装状态，并区分托管项、冲突和副本版本。
2. 我能按场景选择整类或逐项调整，同名 skill 在所有分类中共用一份勾选。
3. 我能补齐各宿主缺失的 skill，保留已有安装方式和本地修改，也能主动统一安装方式。
4. 我能取消勾选来卸载，在一次确认前看到全部变更、冲突和副本风险。
5. 我能单独更新过期副本、管理 Git 忽略规则，或用快捷命令只处理指定分类。

## Implementation Decisions

### 1. 仓库契约锚点与目录边界

- **`package.json`（仓库根目录，新增）**：声明 ESM 模块（`"type": "module"`）、Node >= 18 引擎约束、轻量 TUI 依赖（如 `@clack/prompts`）以及 `bin` 入口（全局命令名 `helio-skills`），支持 `npm install` + `npm link` 一次配置全局可用，同时保留直接 `node` 运行入口。
- **`catalog.json`（仓库根目录，新增）**：分类与 skill 映射的唯一事实源（不向 `skills/*/SKILL.md` 的 frontmatter 注入非标准分类字段，遵守 Agent Skills Open Spec 与既有显式触发约定）。
- **`cli/`（仓库根目录，新增）**：承载新 Wizard 的 CLI 入口、交互流程、核心安装/同步/状态/更新引擎、分类清单解析与校验、Git 忽略区块管理等模块。
- **`scripts/link-skill.mjs`（保持不变）**：继续专用于 `Helio-skills` 仓库内部开发期的 worktree 沙盒调试，不与跨项目分发 Wizard 耦合或合并，避免破坏现有 `AGENTS.md` / `README.md` 文档与习惯。

### 2. 分类清单 Schema 与初始映射（`catalog.json`）

- 分类与 skill 为**多对多**关系（一个 skill 可属于多个分类），按多个分类筛选时自动去重；`all` 为程序动态聚合的内置视图，不在清单中重复维护。
- 清单结构包含两部分：
  - `categories`：有序数组，每项包含 `id`、`label`、`description`，便于后续直接追加新分类而无需改代码。
  - `skills`：对象映射（key 为 `skills/` 下的目录名，value 包含 `categories` 字符串数组）。
- 初始分类与 7 个现有 skill 的映射：
  - `engineering`：`grill-x`、`to-spec`、`to-tickets`、`session-log`、`research`
  - `learning`：`flashcard-extract`、`research`、`grill-x`
  - `general`：`grill-x`、`research`、`session-log`
  - `meta-skill`：`skill-craft`
- 一致性校验：提供校验能力（可在启动时做预警或通过校验命令运行），检查 `skills/` 下的目录与 `catalog.json` 中的登记项是否双向对齐，且所有引用的分类 `id` 均已在 `categories` 中定义。

### 3. 目标项目、宿主与交互流程

- 主菜单提供查看状态、安装或调整 skill、更新独立副本和退出。前三项直接显示当前项目路径并选择宿主。默认勾选 `.agents/skills`、`.claude/skills`，可单选或自定义。相对路径以目标项目为基准。扫描和写入前检查整组路径，拒绝绝对路径、父目录引用、软链接或 junction 越界，包括尚未创建的目录的已有祖先。宿主内的托管链接可指向项目外的源仓库。
- 按清单顺序显示通用效率、学习沉淀、工程开发、元技能及场景说明，分隔后显示「全部 skill」和「完成选择」及去重数。光标从通用效率开始，↑↓ 跳过分隔线。预选所选宿主中清单内托管项的并集，◻、◩、◼ 与已选数/总数同步显示。
- 空格补齐或取消整类，回车进入分类或「全部 skill」。分类内首项为全选，下面显示本类成员及安装状态。空格切换、回车保存、Esc 撤销本次编辑并回到原分类。外层 Esc 返回宿主选择，Ctrl+C 恢复终端并以 130 退出。
- 仅「完成选择」进入下一步。逐宿主补齐缺失项，取消勾选只卸载所选宿主内清单中的托管项。零选择跳过模式。链接默认，编辑会修改源仓库。独立副本需手动更新。可能转换时显示应用范围，默认仅新增项，也可统一全部勾选项并显示转换数。返回时同组宿主保留勾选并重算计划。
- 安装调整在 Git 仓库中先选本地 exclude、共享 .gitignore 或跳过。按宿主和变更类型预览名称，跳过不变项。安装和规则都不变时免确认。整批只确认一次，默认否，拒绝或返回不写入。

### 4. 跨平台链接、托管复制件与冲突保护契约

- **链接模式**：
  - macOS / Linux 使用 `dir` 类型 symlink；Windows 使用 `junction`（无需管理员权限）。
  - 卸载或替换链接时只移除链接本身（Windows 下兼容 `unlink` 失败回退 `rmdir`），严禁递归删除或穿透触碰源仓库内容。
- **复制模式与来源标记（`.helio-origin.json`）**：
  - 复制 skill 目录时，在目标副本目录内写入隐藏标记文件 `.helio-origin.json`，记录：`managedBy`、源仓库路径（`sourceRepo`）、`skill` 名称、复制时的源仓库 Git commit SHA（`sourceCommit`）及时间戳（`copiedAt`）。
  - 按记录提交和当前 HEAD 的同名 skill 子树区分最新、可更新和版本未知。只更新可更新项，复制当前工作目录内容，包含未提交修改。
- **冲突保护与卸载**
  - 同名非托管目录、外部链接、断链和普通文件保留并提示路径，排除在可执行计划外。
  - 删除副本、转为链接或更新前汇总副本数量并说明本地修改会丢失。最新也可能含本地修改。
  - 执行前复查计划，目标变化时停止。替换先暂存新内容，重命名失败恢复原入口。

### 5. 目标 Git 仓库忽略区块管理

- 仅当目标路径解析出有效 Git 目录（兼容常规仓库与 Git worktree）时触发。
- 写入 `.git/info/exclude`（默认推荐）或 `.gitignore` 时，使用带起止注释标记的托管区块（例如 `# >>> helio-skills >>>` 与 `# <<< helio-skills <<<`）：
  - 仅管理由本工具挂载的项目相对路径；
  - 重跑同步或卸载时幂等更新该区块，所有挂载均卸载后清空该区块；
  - 绝不修改或删除托管区块之外的任何用户原有忽略规则。

### 6. CLI 子命令与非交互参数

- 无参数启动向导。`validate` 校验清单。快捷操作默认当前目录，可传 `--target <dir>`，重复 `--host <path>` 替换默认列表。
- `--scope project` 和 `--scope global` 明确报错。前者删除参数即可，后者改由 Agent 查看全局项、用户手动管理全局安装。
- `status` 只读。`update [--yes]` 仅刷新所选宿主的清单内过期副本。
- `[sync] --category <id,...> [--mode link|copy]` 和 `uninstall --category <id,...>` 仅处理指定分类，支持 `--ignore exclude|gitignore|skip`。快捷安装默认链接。`--yes` 跳过常规确认，含更新覆盖。删除副本或转为链接仍需终端整批确认。

## Testing Decisions

- **测试原则**：聚焦外部行为、跨平台文件系统安全契约与幂等性，不绑定内部实现细节。
- **主接缝——核心 CLI 与文件系统契约测试（`node:test` + 离线临时目录 / 临时 Git 仓库）**：
  - 链接模式：验证当前平台下 symlink / Windows junction 创建成功、重跑幂等、安全卸载后源目录文件完好无损。
  - 复制模式：验证目录完整复制与 `.helio-origin.json` 生成、`status` 能准确识别源仓库变更后的 `outdated` 状态、`update` 能将副本刷新至最新。
  - 冲突保护：验证对无 `.helio-origin.json` 的非托管真实目录默认拒绝覆盖与删除。
  - 分类与清单校验：验证多对多分类筛选去重（`engineering`、`learning`、`general`、`meta-skill`、动态 `all`）以及 `catalog.json` 与 `skills/` 的双向一致性校验（缺失登记、悬空条目、非法分类引用均报错）。
  - Git 忽略托管区块：验证在临时 Git 仓库中写入 `.git/info/exclude` 与 `.gitignore` 的幂等性、卸载后清理及对原有规则的零破坏。
- **终端验收** 用 `python3 tests/skills-wizard/acceptance.py` 在隔离 PTY 验证分类与撤销、混合安装、批量卸载、冲突、更新及退出。记录见 [QA](qa.md)。

## Out of Scope

- 不实现 `npx` 远程拉取或发布到 npm registry（坚持本地克隆 `Helio-skills` 作为唯一源仓库）。
- 不改造、合并或替代仓库内部开发调试脚本 [scripts/link-skill.mjs](file:///Users/heli/MyWorkspace/03__Tools/Helio-skills/scripts/link-skill.mjs)。
- 不修改任何现有 `skills/*/SKILL.md` 的 frontmatter 以存储分类信息。
- 不通过修改操作系统文件权限（如 `chmod a-w`）强行模拟“只读链接”（已确认 OS 级 symlink/junction 无链接自身只读属性，防回写需求由复制模式承担）。
- 不内置除 `.agents/skills`、`.claude/skills` 之外的第三方宿主目录硬编码列表（其他路径通过“自定义目录”满足）。

## References

- [项目级分发](../../docs/domains/skills-wizard/adr/0004-project-only-distribution.md)
- [共享选择和安装方式](../../docs/domains/skills-wizard/adr/0005-shared-selection-and-installation-modes.md)
