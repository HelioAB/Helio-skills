# AGENTS.md

## 仓库定位

存放我在真实项目中反复使用、验证过的个人 skills。宁缺毋滥：只有真正用过、确实有效的才留下。

## 目录结构

```text
.
├── skills/<skill-name>/   # 已升格 skill：SKILL.md + 可选 references/、scripts/、tests/（测试夹具，不属于运行结构）
├── drafts/<skill-name>/   # 开发中 skill：升格时，整目录移入 skills/。只有skill自身内容，相关的文档和参考放在docs/、specs/、.scratch/ 中
├── tests/<skill-name>/    # 测试环境：将不同skill隔离到不同目录下
├── docs/                  # 持久化文档（多上下文单体）：GLOSSARY-MAP.md（上下文索引）、adr/（全局 ADR）、domains/<skill>/GLOSSARY.md 与 domains/<skill>/adr/（各 skill 局部术语表与局部 ADR）、可选 research/
├── specs/                 # 阶段性文档：多个spec文件夹 <id>-<type>-<slug>/，每个spec文件夹有 spec.md、tickets/，可选research/
├── .scratch/              # 临时性文档：可选 research/。不被git追踪，随便放什么
├── .claude/
│   ├── settings.json
│   └── skills/            # 本地 junction 链接（gitignored），由 scripts/link-skill.mjs 管理
├── .agents/
│   └── skills/            # 同上：与 .claude/skills 并列的本地链接目录
├── scripts/               # link-skill.mjs（管理本地 skill 链接）、check-triggers.mjs（校验本仓库 skill 触发约定）
└── CHANGELOG.md           # 仓库内唯一持久摘要
```

所有 `*/research/` 文件夹均为外部只读参考材料，不代表本项目的架构、规范、约束。

当每个spec文件夹的对应分支合并到main后，即可删除，如果要回溯需在git历史中检索。

<id>-<type>-<slug>：<id>用 `YYYYMMDD`（创建日期，按时间排序且避免多分支并行撞号），<type>从 [feat | fix | refactor | chore] 中选择，<slug>用动词开头的kebab-case。

测试：处于draft状态或已升格状态的skill，都到其对应的 `tests/<skill-name>/` 下进行测试。

## Skill 触发约定

详见 [docs/adr/0002-multi-host-explicit-invocation-policy.md](docs/adr/0002-multi-host-explicit-invocation-policy.md)，本仓库内新开发或修改的所有 skill 均须遵守（由 `scripts/check-triggers.mjs` 与 `.githooks/pre-commit` 校验）：

- **仅显式按名触发**：`description` 使用宿主无关的按名表述，并同时给出 `/<name>` 与 `$<name>` 示例（如 `Use ONLY when the user explicitly invokes <name> by name (e.g. /<name> or $<name>).` 或 `仅在用户显式按名调用 <name>（如 /<name> 或 $<name>）时使用。`），不得写死单一前缀。
- **正文去前缀**：正文与参考文档中的跨 skill 引用统一使用无前缀名（如 `` `grill-x` ``），带参数的自调用示例采用宿主无关写法。
- **分级双端硬拦截**：默认保持纯 Open Spec 零扩展；仅对高风险 skill（会劫持多轮交互、启动后台 agent 或直接写仓库文件）**成对**配置 `disable-model-invocation: true` 与 `agents/openai.yaml`（`policy.allow_implicit_invocation: false`），不得只配单端。

## 开发流程

分支：
- 仅保留 `main` 常驻分支；
- 所有需求/修复从 `main` 切出 `feat/*` 或 `fix/*`

纯手动 git：分支、提交、PR、合并由用户直接控制。原 workitem / graduation / iteration 自动化流程与两个门槛已于 2026-11-23 整体移除，自动化流程将重新设计；在此之前 agent 只在用户明确要求时执行具体命令，不主动发起流程性动作（不自动同步 main、不自动合并、不自动清理）。
