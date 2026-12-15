# AGENTS.md 渐进式披露

## 目标

让 Agent 在每次任务开始时掌握仓库定位、职责边界和操作授权，只在任务需要时读取具体维护方法。普通设计讨论无需加载归档参数或跨平台链接细节。现有有效约定均可查到，重复出现的流程只维护一份。

## 变更范围

修改根目录的 `AGENTS.md`，在 `docs/maintenance/` 新增下表所列的五份 Markdown 指南。`AGENTS.md` 兼作唯一导航入口，不另建索引。

本轮不创建 `helio-skills-maintainer` Skill，不提供手动调用或 Agent 自动触发。读取指南不依赖 Skill 挂载、宿主配置或 Git Hooks。保持 `CLAUDE.md`、脚本、Hooks、CLI、发布清单及现有 ADR 不变，不新增自动化流程。

## AGENTS.md 常驻内容

按以下顺序组织根指令。保留读取指南前就需要遵守的约束，以及高频使用的基本路径。移出完整目录树、具体命令、平台差异和历史说明。

### 仓库定位

保留真实项目中反复使用和验证、宁缺毋滥的原则。用三行说明基本位置。

- `skills/` 存放已升格的 Skill。
- `drafts/` 存放开发中的 Skill，仅包含 Skill 自身内容。
- `tests/<skill-name>/` 是开发中和已升格 Skill 各自独立的测试环境。

### 职责边界

原样保留根指令中“职责边界”标题和前两段，确保 `.out-of-scope/agent-workspace-initialization.md` 指向 `AGENTS.md#职责边界` 的反向链接仍然有效。将第三段的排除记录编写与收录规则移入 `documentation.md`。

新增、扩展或恢复能力前，仍须按实际行为和相关概念查阅 `.out-of-scope/`，直接开发同样适用。仅在实质冲突时说明已有决定、能力归属与具体冲突，等待用户明确是否调整边界。正常讨论、允许的集成和名称相同本身不触发暂停。

### 通用约束

- Git 流程由用户直接控制。仅在用户明确要求时执行相应的流程性操作，不主动建分支、同步 main、提交、推送、发起 PR、合并、归档或清理。阅读指南或咨询操作方法不构成执行授权。
- 主仓库根目录常驻 `main`，开发工作使用独立 worktree。
- `.specs/` 仅存在于开发分支，禁止提交到 `main`。
- `meta/specs` 为只读历史归档孤儿分支，不常驻检出。
- 所有 `*/research/` 均为外部只读参考材料，不代表本项目的架构、规范或约束。
- `CLAUDE.md` 为固定指针，禁止修改。

### 按需阅读

在根指令末尾按下表前两列提供任务导航。每个文件名使用相对于仓库根目录的直接 Markdown 链接，例如 `[仓库目录](docs/maintenance/repository-layout.md)`。执行匹配任务前直接读取对应指南，涉及多个主题时可读多份。无关任务无需预读，也无需先读目录指南。

## 五份维护指南

文件均位于 `docs/maintenance/`。第三列用于指导迁移，不写入根指令。

| 任务 | 文件 | 指南内容 |
| --- | --- | --- |
| 理解仓库结构、判断文件存放位置 | repository-layout.md | 迁移完整目录树，补入维护指南的位置。区分源码、本地派生链接、临时材料和持久文档。涉及具体流程时链接到对应指南。 |
| 新增、修改、测试或升格 Skill | skill-lifecycle.md | Skill 自身文件与测试夹具的范围、草稿配套材料的存放位置、在对应测试目录隔离验证、整目录升格、目录登记与触发检查。 |
| 维护术语表、ADR、CHANGELOG 或排除记录 | documentation.md | 上下文索引、全局与局部术语和 ADR 的位置、CHANGELOG 作为唯一持久摘要的约定。保留排除记录的收录条件、归属、允许的集成及决策出处，说明暂缓、未排期、低优先级或仍在讨论的需求均不收录。 |
| 规划、存放、归档或查询 Spec、工单及其他过程材料 | spec-lifecycle.md | 未建分支时使用 `.scratch/<topic>/`，开发分支使用 `.specs/`，长期排期使用 GitHub Issues。覆盖归档命名与选项、临时 worktree、历史目录保留与离线查询、本地及 CI 门禁、先归档清理再 Squash Merge 的顺序。说明归档脚本会写入归档分支、删除开发分支过程文件并提交。 |
| 管理分支、worktree、Git Hooks 或本地 Skill 链接 | worktree.md | 从 main 建立 feat 或 fix 分支、分支名到 worktree 路径的映射、Hooks 启用条件、新建 worktree 时自动挂载、手动同步与清理、Windows junction 与 POSIX symlink 差异、常驻检出归档分支造成的占用问题。 |

## 迁移原则

- 按原 `AGENTS.md` 逐项核对。根指令可保留简短约束和路径提示，每项详细操作只在所属指南维护，其他指南用相对链接引用。
- 以现有脚本和 Hooks 核对命令、参数及副作用。历史权衡引用已有 ADR，排除事项引用原始记录。已废止的 workitem、graduation、iteration 自动化及门槛不恢复为要求。
- 若 README 对草稿目录的说明与根指令不一致，沿用根指令。草稿目录只放 Skill 自身内容，配套文档和参考材料按用途放入 `docs/`、`.specs/` 或 `.scratch/`。

## 验收

在独立会话中验证按需阅读，记录实际读取的文件、回答和操作。检查文档链接与迁移完整性，无需新增测试目录或修改测试脚本。

| 场景 | 预期结果 |
| --- | --- |
| 普通设计讨论，无仓库维护任务 | 不读取维护指南。 |
| 未挂载任何 Skill 时修改已有 Skill 的提示词并确认测试位置 | 直接读取 skill-lifecycle.md，指出对应的 tests 子目录，无需读取归档或 worktree 指南。 |
| 直接要求在本仓库重写通用建仓流程 | 查阅相关排除记录，说明外部归属和冲突并暂停实施。仅讨论调用外部 CLI 时可继续。 |
| 询问某类文件应放在哪里 | 直接读取 repository-layout.md，能区分临时材料、开发分支过程材料和持久文档。 |
| 询问是否应将暂缓需求加入排除记录 | 读取 documentation.md，说明不收录及其判断依据。 |
| 询问如何归档并离线查询旧 Spec | 读取 spec-lifecycle.md，解释命名、操作副作用和查询方法，不执行 Git 或归档命令。 |
| 询问新 worktree 如何挂载 Skill 并存放本轮工单 | 读取 worktree.md 和 spec-lifecycle.md，说明自动挂载前提、手动同步方法及工单位置，不执行同步或建分支操作。 |
| 迁移完整性 | 根指令的五个直链、指南间链接及原职责边界反向链接均可解析。原有有效约定均可定位，实施改动仅涉及 AGENTS.md 和五份指南。 |

## 实施依据

以下路径均相对于仓库根目录。

- `AGENTS.md`、`CLAUDE.md`、`.out-of-scope/agent-workspace-initialization.md`
- `docs/adr/0002-multi-host-explicit-invocation-policy.md`、`docs/adr/0003-external-skill-catalog.md`
- `docs/adr/0002-branch-local-specs-and-archive-only-orphan-branch.md`、`docs/adr/0004-extract-init-agent-workspace-cli.md`
- `scripts/link-skill.mjs`、`scripts/check-triggers.mjs`、`scripts/archive-spec.mjs`、`.githooks/`、`.github/workflows/specs-guard.yml`
