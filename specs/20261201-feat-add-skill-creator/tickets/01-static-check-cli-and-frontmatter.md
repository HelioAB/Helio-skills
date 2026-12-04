---
id: "01"
title: "静态检查 CLI 与 Frontmatter 及目录结构合规校验"
depends_on: []
---

# 01: 静态检查 CLI 与 Frontmatter 及目录结构合规校验

## What to build

交付 `skill-craft` 零依赖、跨平台（Node.js >= 18 ESM）的 **静态检查** 工具首版及其自动化回归测试基座，覆盖 CLI 契约、Frontmatter 解析与基础结构合规检查：

- **CLI 契约与错误处理**：支持对目标 skill 目录执行校验，提供人类可读输出、`--json` 结构化报告（符合规格定义的字段与计数结构）与 `--help` 用法说明。存在至少一条 `Blocker` 或参数/路径非法时返回退出码 `1`，其余情况返回 `0`。缺参数、未知选项、路径不存在、非目录目标或文件读取失败时输出清晰可读错误（`--json` 下输出结构化错误 JSON），不得抛出未捕获堆栈。
- **零依赖 Frontmatter 解析**：不引入第三方依赖，正确解析单/双引号标量、多行块字符串（`|`、`|-`、`>`、`>-`）、一层嵌套 `metadata` 映射并兼容 LF/CRLF 换行；遇到未闭合分隔符或语法错误时返回带行号的明确诊断。
- **Frontmatter 与根目录合规规则**：严格以纯 **Open Spec** 为唯一规范基准（不读取宿主仓库 `AGENTS.md` 开设白名单），检测 `SKILL.md` 缺失、非法 frontmatter、`name` 合法性/目录一致性/保留词、`description` 必填/长度上限/尖括号限制、`compatibility` 校验、占位符残留、**单端扩展** 键（`Info`）与未知键（`Major`）区分，以及根目录反模式冗余文档（`Major`）与其他非标准目录/文件（如 `tests/`、`agents/`，报 `Info`）的分层分级。
- **零依赖回归测试套件**：提供可直接运行的自动化测试入口与正负夹具，覆盖合法极简 skill、多行块与 CRLF 解析、Frontmatter 各类违规、根目录非标准项分层以及 CLI 参数与异常退出行为。

## References

- [Spec](../spec.md)
- [GLOSSARY](../../../docs/domains/skill-craft/GLOSSARY.md)
- [ADR-0002](../../../docs/domains/skill-craft/adr/0002-strict-open-spec-baseline.md)

## Acceptance criteria

- [ ] 无外部依赖即可在 Node.js >= 18 环境下运行静态检查 CLI，`--help` 输出清晰用法，`--json` 输出符合规格的合法 JSON 结构。
- [ ] 对缺少参数、未知选项、不存在路径、非目录路径等异常输入返回退出码 `1` 并输出可读错误（`--json` 模式下为合法错误 JSON），无未捕获异常堆栈。
- [ ] Frontmatter 解析器正确处理单/双引号、`|`/`|-`/`>`/`>-` 多行块、一层嵌套 `metadata` 及 CRLF 换行，并对未闭合或语法错误报告具体行号。
- [ ] 完整实现并准确分级规格中的 Frontmatter、占位符与根目录检查规则：反模式冗余文档（如 `README.md`、`CHANGELOG.md`）报 `Major`，已知 **单端扩展** 键及 `tests/`、`agents/openai.yaml` 等未知辅助项仅报 `Info`，退出码仅受 `Blocker` 与 CLI 错误触发为 `1`。
- [ ] 自动化测试入口零依赖运行并全部通过上述场景的正负回归夹具。
