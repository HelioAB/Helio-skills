# AGENTS.md

## 仓库定位

存放我在真实项目中反复使用、验证过的个人 skills。宁缺毋滥：只有真正用过、确实有效的才留下。

## 职责边界

新增 Skill、扩展已有职责或恢复历史能力前，先按提议要实现的行为和相关概念查阅 [.out-of-scope/](.out-of-scope/)。直接开发任务同样适用，即使没有调用 Skill 或提及旧名称。例如，给新项目建 Git 仓库或生成 Agent 骨架时，先查[工作区初始化](.out-of-scope/agent-workspace-initialization.md)。

只有实际行为与现有边界冲突时才暂停实施。说明已有决定、能力归属和具体冲突，等待用户明确是否重新划定边界。正常讨论、调用外部 CLI、评估薄封装或维护允许的集成可继续，名称相同本身不构成冲突。

排除记录按概念说明当前边界、归属、允许的集成和决策出处，历史权衡保留在全局 ADR。只收录已明确排除、容易再次提出且遗忘后会导致重复开发或职责混乱的事项。“本轮暂不做”、尚未排期、优先级低或仍在讨论的需求均不收录。

## 目录结构

```text
.
├── skills/<skill-name>/   # 已升格 skill：SKILL.md + 可选 references/、scripts/、tests/（测试夹具，不属于运行结构）
├── drafts/<skill-name>/   # 开发中 skill：升格时，整目录移入 skills/。只有skill自身内容，相关的文档和参考放在docs/、.specs/、.scratch/ 中
├── tests/<skill-name>/    # 测试环境：将不同skill隔离到不同目录下
├── .out-of-scope/         # 按概念记录已明确排除的职责及允许的集成
├── docs/                  # 持久化文档（多上下文单体）：GLOSSARY-MAP.md（上下文索引）、adr/（全局 ADR）、domains/<skill>/GLOSSARY.md 与 domains/<skill>/adr/（各 skill 局部术语表与局部 ADR）、可选 research/
├── .specs/                # 仅存在于开发分支的过程产物目录（Spec、tickets、research、prototype 及多轮 QA 迭代记录），合入 main 前通过 scripts/archive-spec.mjs 归档到 meta/specs 并从代码分支删除
├── .scratch/              # 临时性文档：未建分支前的草稿/调研/原型（.scratch/<topic>/），不被 git 追踪，随便放什么
├── .worktree/             # 本地多分支开发 worktree 目录（gitignored）：按 .worktree/<branch-slug> 放置 feat/*、fix/* 分支（主目录保持 main；meta/specs 不常驻 worktree）
├── .claude/
│   ├── settings.json
│   └── skills/            # 本地目录链接（Windows junction / POSIX symlink，gitignored），由 scripts/link-skill.mjs 管理
├── .agents/
│   └── skills/            # 同上：与 .claude/skills 并列的本地链接目录
├── .githooks/             # 本地 Git Hooks（通过 core.hooksPath .githooks 启用）：pre-commit 校验 CLAUDE.md 固定指针并禁止在 main 提交 .specs/；post-checkout 在新建 worktree 时自动同步 skill 链接
├── .github/workflows/     # 云端 CI 门禁：specs-guard.yml 阻断目标为 main 且仍含 .specs/ 的 PR
├── scripts/               # link-skill.mjs（挂载 skill）、archive-spec.mjs（合入 main 前一键归档 .specs/ 到 meta/specs 并清理）、check-triggers.mjs（校验本仓库 skill 触发约定）
└── CHANGELOG.md           # 仓库内唯一持久摘要
```

所有 `*/research/` 文件夹均为外部只读参考材料，不代表本项目的架构、规范、约束。

阶段性过程产物（Spec、tickets、research、prototype）在开发分支的 `.specs/` 目录内随代码演进；合入 `main` 前执行 `node scripts/archive-spec.mjs` 通过系统临时 worktree 一次性归档到只读孤儿分支 `meta/specs` 并从当前开发分支删除，再通过 Squash Merge 合入 `main`（`meta/specs` 原有历史目录保持不变，不做物理 `archive/` 迁移，离线可用 `git show meta/specs:<dir>/spec.md` 查阅）。未建分支前的草稿放 `.scratch/<topic>/`，长期排期放 GitHub Issues。

归档目录默认命名：`YYYYMMDD-<branch-slug>`（例如 `20261209-feat-add-foo`，支持 `--dir` 覆盖、可选 `--pr` 与 `--dropped` 标记）。

测试：处于draft状态或已升格状态的skill，都到其对应的 `tests/<skill-name>/` 下进行测试。

## 开发流程

分支：
- `main` 为唯一代码常驻分支，`meta/specs` 为只读历史归档孤儿分支；
- 所有需求/修复从 `main` 切出 `feat/*` 或 `fix/*`，在分支内 `.specs/` 维护过程文档，合入 `main` 前运行 `node scripts/archive-spec.mjs` 归档并清理 `.specs/`，然后以 Squash Merge 合入 `main`。
- 双层门禁：本地 `.githooks/pre-commit` 禁止在 `main` 直接提交 `.specs/`（开发分支放行），GitHub 仓库限制仅允许 Squash Merge 且 `.github/workflows/specs-guard.yml` 阻断仍含 `.specs/` 的 PR。

Worktree：
- 主仓库根目录常驻 `main`；并行开发的 `feat/*`、`fix/*` 分支统一放入 `.worktree/<branch-slug>`（分支名中的 `/` 替换为 `-`，例如 `feat/add-foo` → `.worktree/feat-add-foo`，与归档命名中的 `<branch-slug>` 保持一致；`.worktree/` 已被 `.gitignore` 忽略）。
- 不要将 `meta/specs` 常驻检出到 `.worktree/`：`scripts/archive-spec.mjs` 归档时会在系统临时目录创建临时 worktree 检出 `meta/specs`，常驻检出会引发分支已被占用的冲突。
- 新建 worktree 中 gitignored 的 `.claude/skills/*` 与 `.agents/skills/*` 在启用 `git config core.hooksPath .githooks` 后，由 `.githooks/post-checkout` 自动调用 `node scripts/link-skill.mjs sync` 挂载到该 worktree 自身的 `skills/*`（原生兼容 Windows junction 与 macOS/Linux symlink）；也可手动执行 `node scripts/link-skill.mjs sync [<worktree-path>]`。删除 worktree 前建议先运行 `node scripts/link-skill.mjs clean [<worktree-path>]`（或按单个 skill 运行 `remove`）移除链接，Windows 上可避免递归删除穿透 junction。

纯手动 git：分支、提交、PR、合并由用户直接控制。原 workitem / graduation / iteration 自动化流程与两个门槛已于 2026-11-23 整体移除，自动化流程将重新设计；在此之前 agent 只在用户明确要求时执行具体命令，不主动发起流程性动作（不自动同步 main、不自动合并、不自动清理）。
