# AGENTS.md

## 仓库定位

存放我在真实项目中反复使用、验证过的个人 skills。宁缺毋滥：只有真正用过、确实有效的才留下。

- `skills/` 存放已升格的 Skill。
- `drafts/` 存放开发中的 Skill，仅包含 Skill 自身内容。
- `tests/<skill-name>/` 是开发中和已升格 Skill 各自独立的测试环境。

## 职责边界

新增 Skill、扩展已有职责或恢复历史能力前，先按提议要实现的行为和相关概念查阅 [.out-of-scope/](.out-of-scope/)。直接开发任务同样适用，即使没有调用 Skill 或提及旧名称。例如，给新项目建 Git 仓库或生成 Agent 骨架时，先查[工作区初始化](.out-of-scope/agent-workspace-initialization.md)。

只有实际行为与现有边界冲突时才暂停实施。说明已有决定、能力归属和具体冲突，等待用户明确是否重新划定边界。正常讨论、调用外部 CLI、评估薄封装或维护允许的集成可继续，名称相同本身不构成冲突。

## 通用约束

- Git 流程由用户直接控制。仅在用户明确要求时执行相应的流程性操作，不主动建分支、同步 main、提交、推送、发起 PR、合并、归档或清理。阅读指南或咨询操作方法不构成执行授权。
- 主仓库根目录常驻 `main`，开发工作使用独立 worktree。
- `.specs/` 仅存在于开发分支，禁止提交到 `main`。
- `meta/specs` 为只读历史归档孤儿分支，不常驻检出。
- 所有 `*/research/` 均为外部只读参考材料，不代表本项目的架构、规范或约束。
- `CLAUDE.md` 为固定指针，禁止修改。

## 按需阅读

回答或动手前，先打开并阅读与任务直接对应的指南。仅判断文件位置时只读仓库目录，其他任务无需先读仓库目录。涉及多项任务时可读多份，无关任务无需预读。

| 任务 | 指南 |
| --- | --- |
| 理解仓库结构、判断文件存放位置 | [仓库目录](docs/maintenance/repository-layout.md) |
| 新增、修改、测试或升格 Skill | [Skill 生命周期](docs/maintenance/skill-lifecycle.md) |
| 维护术语表、ADR、CHANGELOG 或排除记录 | [文档维护](docs/maintenance/documentation.md) |
| 规划、存放、归档或查询 Spec、工单及其他过程材料 | [过程材料管理](docs/maintenance/spec-lifecycle.md) |
| 管理分支、worktree、Git Hooks 或本地 Skill 链接 | [Worktree 与本地链接](docs/maintenance/worktree.md) |

持久文档：docs/GLOSSARY-MAP.md（上下文索引）+ docs/adr/（全局 ADR）+ docs/domains/<ctx>/GLOSSARY.md 与 docs/domains/<ctx>/adr/（各上下文术语表与局部 ADR）。
