# 将技能重命名为 init-agent-workspace 并更新定位描述

## Problem Statement

当前仓库中的技能名为 `init-project`，名称过于宽泛，且仅反映了早期通用项目环境初始化的定位，未能准确体现其面向 AI 协作开发项目（Agent 工作区骨架 + AI CLI 工具校准）的长期职责。需要将技能正式重命名为 `init-agent-workspace`，同步对齐内部引用与定位描述，同时确保已使用旧名称初始化过 Codex CLI 规则的机器在后续重跑时不会产生重复规则或破坏性变更。

## Solution

将技能标识符、顶层文档标题、定位描述与 Codex CLI 规则托管块标记统一更新为 `init-agent-workspace`：

- 在 `drafts/init-agent-workspace/SKILL.md` 中更新技能名称、整体定位，并在正文补充后续规划模块蓝图（`AGENTS.md`/`.agents/` 与 `git init`/通用 `.gitignore`），同时保持 frontmatter `description` 仅覆盖整体定位与当前已就绪模块的触发条件，避免宿主 Agent 误触发未实现模块。
- 在 `drafts/init-agent-workspace/scripts/setup-codex-cli.mjs` 与 `drafts/init-agent-workspace/references/codex-cli-setup.md` 中同步更新托管块标记为 `init-agent-workspace:codex-dangerous-rules`，并使脚本原地兼容迁移旧标记 `init-project:codex-dangerous-rules`。
- 技能当前位于本仓库 `drafts/init-agent-workspace/` 目录下，本次不新增新模块的脚本或参考文档。

## Expected Behaviors

1. 宿主 Agent 读取 `drafts/init-agent-workspace/SKILL.md` 时，识别到的技能名称为 `init-agent-workspace`，frontmatter `description` 仅声明整体定位与当前已就绪模块的触发场景，不会因用户请求创建 `AGENTS.md` 或执行 `git init` 而提前误触发。
2. 开发者或维护者阅读 `drafts/init-agent-workspace/SKILL.md` 正文时，可以清晰看到技能的长期定位（面向 AI 协作开发项目的 Agent 工作区与工具环境初始化）、当前已就绪的能力路由，以及后续规划中的模块蓝图（1. 自动生成空的 `AGENTS.md` 与 `.agents/` 目录；2. Codex CLI 初始化；3. 自动执行 `git init` 与生成通用 `.gitignore`）。
3. 在全新环境中运行 `drafts/init-agent-workspace/scripts/setup-codex-cli.mjs` 后，生成的 `rules/default.rules` 使用 `# >>> init-agent-workspace:codex-dangerous-rules >>>` 与 `# <<< init-agent-workspace:codex-dangerous-rules <<<` 包裹托管规则块。
4. 在已包含旧标记 `# >>> init-project:codex-dangerous-rules >>>` / `# <<< init-project:codex-dangerous-rules <<<` 的 `rules/default.rules` 上运行 `drafts/init-agent-workspace/scripts/setup-codex-cli.mjs` 时，脚本原地将旧托管块迁移替换为新托管块，不产生重复规则，且完整保留块外用户自定义规则与注释。
5. 对已使用新标记的 `rules/default.rules` 重复执行 `drafts/init-agent-workspace/scripts/setup-codex-cli.mjs` 时保持幂等（返回 `unchanged`），`--dry-run` 模式下不写入磁盘也不创建备份文件。
6. `drafts/init-agent-workspace/references/codex-cli-setup.md` 中的托管块示例与说明与脚本行为一致，明确展示新标记并注明对旧 `init-project:*` 标记的兼容迁移。

## Implementation Decisions

本次变更的契约锚点文件（Contract Anchor Paths）严格限定为以下 3 个文件，不新增其他代码或参考文档：

1. **`drafts/init-agent-workspace/SKILL.md`**：
   - 将 frontmatter `name` 改为 `init-agent-workspace`，顶层一级标题改为 `# init-agent-workspace`。
   - 更新 frontmatter `description`：声明跨平台 AI 协作项目 Agent 工作区与工具环境初始化的整体定位，并将触发条件限定在当前已就绪模块的初始化与校准场景（不包含未实现模块的触发词），并同步显式调用声明为 `/init-agent-workspace` 或 `$init-agent-workspace`。
   - 更新正文简介与能力路由说明：保留现有已就绪路由条目，并在正文中以明确标注“规划中/待实现”的方式列出后续拟扩展模块蓝图：
     - 生成空的 `AGENTS.md` 与 `.agents/` 文件夹；
     - 自动执行 `git init` 并生成通用 `.gitignore`（供后续按需删减）。
2. **`drafts/init-agent-workspace/scripts/setup-codex-cli.mjs`**：
   - 将托管块起止标记更新为 `# >>> init-agent-workspace:codex-dangerous-rules >>>` 与 `# <<< init-agent-workspace:codex-dangerous-rules <<<`。
   - 保持对旧托管块标记 `# >>> init-project:codex-dangerous-rules >>>` / `# <<< init-project:codex-dangerous-rules <<<` 的识别与原地迁移能力：命中旧托管块时，将其替换为新托管块，并继续对块外内容执行重复规则收编与自定义规则保留告警。
   - 若同时存在异常残留场景（例如旧标记与新标记并存或块外存在同构规则），收编后确保最终文件仅保留单一新托管块且零重复规则。
   - 保持原有 CLI 参数、退出码（`0`/`1`/`2`/`3`/`4`）、无损合并、备份与写后双校验回滚契约不变。
3. **`drafts/init-agent-workspace/references/codex-cli-setup.md`**：
   - 将文档中的托管块示例与说明从 `init-project:codex-dangerous-rules` 更新为 `init-agent-workspace:codex-dangerous-rules`。
   - 在规则收编说明中补充对历史 `init-project:codex-dangerous-rules` 托管块的原地兼容迁移说明。

## Testing Decisions

好的验证应聚焦外部可观测行为与文档契约一致性，而不绑定脚本内部私有函数实现。`tests/init-agent-workspace/` 当前仅包含 `archive-spec` 与 `setup-spec-archive` 的端到端测试，尚无 `setup-codex-cli.mjs` 的既有测试套件，本次采用以下确认的最小验证边界：

- **可执行脚本验证（单一 CLI 外部验证面）**：
  - 通过直接调用 `node drafts/init-agent-workspace/scripts/setup-codex-cli.mjs --codex-home <临时目录> --json` 在隔离临时目录中验证外部行为：
    1. **全新初始化**：验证生成的 `rules/default.rules` 包含新托管块标记 `# >>> init-agent-workspace:codex-dangerous-rules >>>` / `# <<< init-agent-workspace:codex-dangerous-rules <<<`，且写后校验通过。
    2. **旧标记原地兼容迁移**：在临时目录预置含旧标记 `# >>> init-project:codex-dangerous-rules >>>` 托管块以及块前/块后用户自定义规则的 `default.rules`，执行脚本后断言旧块已被原地替换为新托管块、0 重复规则、自定义规则无损保留。
    3. **幂等重跑与 `--dry-run`**：对已迁移文件再次运行返回 `unchanged`；对含旧标记文件运行 `--dry-run --json` 时报告预期变更但不修改磁盘文件、不产生 `.bak-*` 备份。
- **文档与静态一致性检查（非代码变更）**：
  1. 人工核对 `drafts/init-agent-workspace/SKILL.md`：frontmatter `name` 为 `init-agent-workspace`，`description` 未引入未实现模块触发词，正文清晰区分已就绪路由与规划蓝图，并运行 `node scripts/check-triggers.mjs` 通过触发约定校验。
  2. 人工核对 `drafts/init-agent-workspace/references/codex-cli-setup.md`：示例与说明均已切换为新标记并注明旧标记兼容策略。
  3. 检索 `drafts/init-agent-workspace/` 中的 `init-project`：确认上述 3 个契约锚点文件除刻意保留的旧标记兼容逻辑外无遗漏的旧名称引用。

## Out of Scope

- 不实现“自动生成空的 `AGENTS.md` 与 `.agents/` 文件夹”模块（不新建对应的 `references/*.md` 或 `scripts/*`）。
- 不实现“自动执行 `git init` 与生成通用 `.gitignore`”模块（不新建对应的 `references/*.md` 或 `scripts/*`）。
- 不修改已有的 `spec-archive` 模块（`drafts/init-agent-workspace/references/spec-archive-setup.md`、`drafts/init-agent-workspace/scripts/setup-spec-archive.mjs` 及其测试）中的 `init-project:*` 托管块标记（如需同步重命名另行处理）。
- 不修改 Codex CLI 现有的 `config.toml` 目标配置项、高危命令规则内容、退出码语义或校验命令。
- 不在变更完成后自动执行 `git commit`。

## Further Notes

- 技能已迁入本仓库 `drafts/init-agent-workspace/`（测试位于 `tests/init-agent-workspace/`），遵循仓库根目录 `AGENTS.md` 约定；当前仍处于 draft 状态，尚未通过 `scripts/link-skill.mjs` 挂载到 `.claude/skills/` 或 `.agents/skills/`。
- 若执行环境未安装 `codex` CLI，脚本的前置校验会按既定契约以退出码 `4`（`CODEX_NOT_FOUND`）退出且不改动文件；端到端 CLI 验证需在 `PATH` 可解析到 `codex` 的环境中运行。
