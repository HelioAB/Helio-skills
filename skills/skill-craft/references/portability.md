# 跨平台兼容性与单端扩展速查（Portability）

本文件为条件参考，仅在目标 skill 包含或讨论 **单端扩展（Host Extension）** 时读取。

## 1. 三套规范层级对照

| 维度 | Core **Open Spec**（唯一规范基准） | Claude Code 单端扩展 | OpenAI Codex 单端扩展 |
| :--- | :--- | :--- | :--- |
| **定位** | 跨平台最大公约数，安装到任意宿主一致生效 | Claude Code 宿主专属 frontmatter 与运行时增强 | Codex 独立元数据文件，解耦 UI 与策略 |
| **标准目录** | `SKILL.md`、`scripts/`、`references/`、`assets/` | `.claude/skills/<name>/`（支持同目录结构） | `.agents/skills/<name>/`，外加可选 `agents/openai.yaml` |
| **Frontmatter 字段** | `name`、`description`、`license`、`compatibility`、`metadata`、`allowed-tools` | 在 `SKILL.md` frontmatter 直接扩展宿主字段 | 保持 `SKILL.md` frontmatter 精简，专有配置放入 `agents/openai.yaml` |
| **未识别时的表现** | 所有兼容宿主必须支持 | 非 Claude Code 宿主可能静默忽略，严格校验器可能拒收 | 非 Codex 宿主会忽略 `agents/` 目录 |

## 2. 常见单端扩展清单

### Claude Code Frontmatter 扩展字段

- `disable-model-invocation`：禁止模型自动隐式触发，仅允许用户显式 `/skill-name` 调用。
- `user-invocable`：控制是否作为斜杠命令向用户暴露。
- `context`（如 `context: fork`）：在隔离的 subagent 上下文中运行。
- `argument-hint`：斜杠命令补全时的参数提示。
- `model` / `agent` / `effort` / `hooks` / `paths` / `shell`：模型绑定、代理类型、推理强度、钩子或路径限定等宿主运行时选项。

### Claude Code 运行时专属正文语法

- `$ARGUMENTS`、`$0` / `$N`：调用参数插值。
- `${CLAUDE_SKILL_DIR}`：技能目录绝对路径变量。
- 动态命令注入（在正文执行内联 shell 片段注入上下文）。

### OpenAI Codex 独立元数据文件

- `agents/openai.yaml`：
  - `interface`：UI 展示名称、简短描述、图标与默认提示词。
  - `policy.allow_implicit_invocation`：控制是否允许模型隐式触发（`false` 等价于纯显式调用）。
  - `dependencies`：声明依赖的 MCP 服务器或外部工具。
- 正文调用习惯：`$skill-name` 显式引用。

## 3. 显式调用策略对照

| 目标 | 推荐表达方式 | 跨平台效果 |
| :--- | :--- | :--- |
| **纯 Open Spec（默认推荐）** | 仅在 `description` 文案中写明“仅在用户显式按名调用 `<name>`（如 `/<name>` 或 `$<name>`）时使用”并写清排除边界 | 双端零扩展告警，兼容多宿主前缀，依赖模型遵守描述约束 |
| **强约束显式调用（Claude Code）** | 添加 `disable-model-invocation: true` | Claude Code 运行时硬拦截；静态检查归为 `Info` |
| **强约束显式调用（Codex）** | 在 `agents/openai.yaml` 中设置 `policy.allow_implicit_invocation: false` | Codex 运行时硬拦截；静态检查对 `agents/` 归为 `Info` |

## 4. 审查处理口径

1. **单端扩展一律不判规范违规**：已知 Claude Code frontmatter 扩展键与 Codex `agents/openai.yaml` 均标记为 `Info`，客观说明其在其他宿主上的忽略或兼容影响，不升级为 `Blocker` 或 `Major`。
2. **未知键按 `Major` 处理**：既不属于 Open Spec 6 个标准键，也不属于已知单端扩展列表的 frontmatter 键，很可能是拼写错误（如 `disable-invocation`、`descriptions`），保持 `Major`。
3. **正文强耦合单端运行时语法需语义评估**：若通用 skill 在正文中直接依赖 `${CLAUDE_SKILL_DIR}` 或动态命令注入等单端语法，且未说明适用宿主或通用替代方式，给出 `Minor`（有明显说明缺口）或 `Major`（在另一宿主必然失效）建议。
4. **不主动建议增补单端扩展**：除非用户明确要求面向特定宿主强化配置，否则保持纯 **Open Spec** 简洁形态，不主动建议添加 `disable-model-invocation` 或生成 `agents/openai.yaml`。
