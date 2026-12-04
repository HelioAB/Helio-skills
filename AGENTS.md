# AGENTS.md

## 仓库定位

存放我在真实项目中反复使用、验证过的个人 skills。宁缺毋滥：只有真正用过、确实有效的才留下。

## 目录结构

```text
.
├── skills/<skill-name>/   # 已升格 skill：SKILL.md + 可选 references/、scripts/、tests/（测试夹具，不属于运行结构）
├── drafts/<skill-name>/   # 开发中 skill：升格时，整目录移入 skills/。只有skill自身内容，相关的文档和参考放在docs/、.spec/、.scratch/ 中
├── tests/<skill-name>/    # 测试环境：将不同skill隔离到不同目录下
├── docs/                  # 持久化文档（多上下文单体）：GLOSSARY-MAP.md（上下文索引）、adr/（全局 ADR）、domains/<skill>/GLOSSARY.md 与 domains/<skill>/adr/（各 skill 局部术语表与局部 ADR）、可选 research/
├── .spec/                 # 当前 worktree 挂载的单个阶段性 Spec（本地 junction，gitignored，.rgignore 放行），指向 meta/specs 孤儿分支中的 <id>-<type>-<slug>/，内含 spec.md、tickets/，可选 research/
├── .scratch/              # 临时性文档：可选 research/。不被git追踪，随便放什么
├── .claude/
│   ├── settings.json
│   └── skills/            # 本地 junction 链接（gitignored），由 scripts/link-skill.mjs 管理
├── .agents/
│   └── skills/            # 同上：与 .claude/skills 并列的本地链接目录
├── scripts/               # link-skill.mjs（挂载 skill）、link-spec.mjs（挂载当前分支的单 Spec 及安装 pre-push 提醒 hook）
└── CHANGELOG.md           # 仓库内唯一持久摘要
```

所有 `*/research/` 文件夹均为外部只读参考材料，不代表本项目的架构、规范、约束。

阶段性 Spec 统一保存在同仓孤儿分支 `meta/specs`（本地常驻 worktree：`.worktree/_specs/`），扁平存放、不做物理 `archive/` 迁移，生命周期状态由 `spec.md` frontmatter 的 `status` 与 `pr` 字段维护；代码分支 PR / 合并提交通过 `Spec: <id>-<type>-<slug>` Trailer 与链接做双向索引（离线可用 `git show meta/specs:<id>/spec.md` 查阅）。迁移过渡期旧分支上残留的 `specs/` 目录将逐步清理。

<id>-<type>-<slug>：<id>用 `YYYYMMDD`（创建日期，按时间排序且避免多分支并行撞号），<type>从 [feat | fix | refactor | chore] 中选择，<slug>用动词开头的kebab-case。

测试：处于draft状态或已升格状态的skill，都到其对应的 `tests/<skill-name>/` 下进行测试。

## 开发流程

分支：
- `main` 为唯一代码常驻分支，`meta/specs` 为仅存放阶段性 Spec 的孤儿分支；
- 所有需求/修复从 `main` 切出 `feat/*` 或 `fix/*`

纯手动 git：分支、提交、PR、合并由用户直接控制。原 workitem / graduation / iteration 自动化流程与两个门槛已于 2026-11-23 整体移除，自动化流程将重新设计；在此之前 agent 只在用户明确要求时执行具体命令，不主动发起流程性动作（不自动同步 main、不自动合并、不自动清理）。
