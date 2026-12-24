# Skill 生命周期

## 开发与修改

新增、扩展或恢复能力前，先按[职责边界](../../AGENTS.md#职责边界)核对实际行为。开发中的 Skill 放在 `drafts/<skill-name>/`，已升格的在 `skills/<skill-name>/`。

目录中只放 Skill 自身内容。以 `SKILL.md` 为入口，按需附带运行所需的 `references/`、`scripts/` 和宿主配置。内部 `tests/` 仅放测试夹具，不属于运行结构。

配套文档和调研材料按用途分开放置。持久文档放 `docs/`，开发分支的过程材料放 `.specs/`，未建分支的草稿放 `.scratch/<topic>/`。不要在草稿目录内另存开发过程或升格证据。

## 触发与验证

- 仅允许显式按名调用。在 `description` 中同时给出 `/<name>` 和 `$<name>` 两种示例，正文引用其他 Skill 时使用无前缀名称。
- 低风险 Skill 默认靠描述约束。对高风险或易误触发的 Skill，按[多宿主触发策略](../adr/0002-multi-host-explicit-invocation-policy.md)评估双端拦截。启用时在 `SKILL.md` 设置 `disable-model-invocation: true`，并在 `agents/openai.yaml` 的 `policy` 下设置 `allow_implicit_invocation: false`。
- 在仓库根目录运行 `node scripts/check-triggers.mjs`，检查 [脚本](../../scripts/check-triggers.mjs)覆盖的两个源码目录中的调用示例和拦截配置配对情况。

自本次开发起，本仓库对开发中和已升格的 Skill 均采用以下验证边界。其他项目依各自的职责边界与授权执行。

- 开发者可静态审阅 Skill 内容，自动化验证仅限快速形式检查，例如核对链接、路径、触发声明和配置配对。禁止为开发验证自行启动额外模型、自动运行 Skill 效果测试、盲测或批量评测。
- 每个 Skill 的测试环境均隔离在仓库根目录下对应的 `tests/<skill-name>/`，例如 `tests/session-log/`。隔离目录本身不授予运行效果测试的权限。
- 开发者须在 Skill 中完整表达约定行为，交付时说明已做的检查和未实测的效果。由用户亲自运行 Skill、判断实际效果并反馈。形式检查通过不能证明行为符合预期。

## 升格与登记

升格时将 `drafts/<skill-name>/` 整目录移到 `skills/<skill-name>/`，独立测试环境保留原位。增删已升格 Skill 时同步更新根目录 [catalog.json](../../catalog.json)，确保登记与 `skills/` 双向一致。分类只在清单维护，保留扁平源码目录，详见[分类决策](../adr/0003-external-skill-catalog.md)。
