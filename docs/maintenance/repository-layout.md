# 仓库目录

以下路径相对于仓库根目录。点开头的目录有些只在本地或开发分支出现。

```text
.
├── skills/<skill-name>/     已升格的 Skill 源码
├── drafts/<skill-name>/     开发中的 Skill 源码
├── tests/<skill-name>/      每个 Skill 独立的测试环境
├── catalog.json             已升格 Skill 的分类定义和映射
├── cli/                     分发向导源码
├── .out-of-scope/           已明确排除的职责及允许的集成
├── docs/
│   ├── maintenance/         仓库维护指南
│   ├── GLOSSARY-MAP.md      上下文索引
│   ├── adr/                 全局决策
│   ├── domains/<skill>/     局部 GLOSSARY.md 和 adr/
│   └── research/            可选的外部只读参考材料
├── .specs/                  开发分支的过程材料
├── .scratch/<topic>/        未建分支的本地草稿
├── .worktree/<branch-slug>/ 本地开发工作树
├── .claude/
│   ├── settings.json        Claude Code 项目设置
│   └── skills/              本地 Skill 链接
├── .agents/skills/          本地 Skill 链接
├── .githooks/               pre-commit、post-checkout
├── .github/workflows/       含 specs-guard.yml
├── scripts/
│   ├── link-skill.mjs       管理本地链接
│   ├── archive-spec.mjs     归档过程材料
│   └── check-triggers.mjs   校验触发约定
├── AGENTS.md                仓库指令和维护导航
├── CLAUDE.md                指向 AGENTS.md 的固定指针
└── CHANGELOG.md             仓库唯一持久摘要
```

## 如何选位置

- 修改 [Skill 本身](skill-lifecycle.md)时编辑源码目录。两个宿主的链接和 `.worktree/` 均由 Git 忽略，链接可能指向另一个工作树，详见[本地链接](worktree.md)。
- 未建分支的草稿放 Git 忽略的 `.scratch/<topic>/`。需要随开发分支演进的 Spec、工单、原型和 QA 记录放 `.specs/`，详见[过程材料管理](spec-lifecycle.md)。
- 需要长期保留的术语与决策放 `docs/`，按影响范围选择全局或局部位置，详见[文档维护](documentation.md)。
