---
id: "02"
title: "Codex 全局配置改为“只补缺失”并补齐测试"
depends_on: []
---

# 02: Codex 全局配置改为“只补缺失”并补齐测试

## What to build

将 Codex CLI 全局配置能力（针对 `$CODEX_HOME/config.toml` 或 `~/.codex/config.toml`，以及 `rules/default.rules`）由“每次强制对齐目标状态”调整为“只补缺失”策略：

- 目标键不存在时写入推荐值：`sandbox_mode = "danger-full-access"`、`approval_policy = "on-request"`、`approvals_reviewer = "auto_review"`，以及 `[tui].status_line` 推荐项（模型与推理强度、上下文占比、累计 token、当前目录）。
- 目标键已存在时一律保留用户当前值，不覆盖，并在执行结果（含 `--dry-run` 与 `--json`）中提示当前值与推荐值的差异。
- 不再写入 `web_search`、`model_reasoning_summary`、`show_raw_agent_reasoning`；若用户机器上已存在这些键，原样保留，既不新增也不删除。
- 保留遗留清理与高危命令规则能力：同步移除历史遗留的 `[sandbox_workspace_write]` 表；在 `rules/default.rules` 托管块内写入 4 条 `decision = "prompt"` 的高危命令规则（`rm` 的 `-rf` 类变体、`git push` 的 force 类变体、`git reset --hard`、`git clean` 的 force 类变体），托管块只保留一份并将旧标记迁移为新标记，用户自定义的同类规则保留并告警。
- 保留全部既有护栏：执行前检查 `codex` 可执行文件是否存在（不存在时不改动任何文件并报错退出）、TOML 无损合并（保留注释、换行符风格与其他表，顶层键位于第一个表头之前）、仅在实际变更时生成带时间戳备份、写入后校验配置可加载与规则可生效（任一失败自动回滚）、对自定义模型目录（`model_catalog_json`）做只读检查并在缺字段时告警。
- 保留 Windows 与 Linux 兼容逻辑，同步更新 Codex CLI 参考文档（版本号标注为 `0.174.0`，与“只补缺失”及移除旧键后的目标行为一致，且不提及 `init-doc-lifecycle`）。
- 在隔离测试环境中补齐 Codex 全局配置的子进程端到端测试（使用临时 `CODEX_HOME` 与 PATH 上的假 `codex` 桩）。

## References

- [Spec](../spec.md)
- [init-agent-workspace 术语表](../../../docs/domains/init-agent-workspace/GLOSSARY.md)
- [ADR-0001: Codex 全局配置采用“只补缺失”](../../../docs/domains/init-agent-workspace/adr/0001-codex-global-config-fill-missing-only.md)

## Acceptance criteria

- [ ] 空配置环境中运行后一次性补齐 `sandbox_mode`、`approval_policy`、`approvals_reviewer`、`[tui].status_line` 及 4 条高危命令规则；不写入 `web_search`、`model_reasoning_summary`、`show_raw_agent_reasoning`
- [ ] 重复运行呈幂等：不产生新变更、不重复写入规则块、不新增备份文件
- [ ] 配置文件中已有不同值或已有 `status_line`、旧 3 键时，原样保留用户值且不覆盖，并在结果中明确提示与推荐值的差异
- [ ] 存在历史 `[sandbox_workspace_write]` 表或旧标记托管规则块时被正确清理/迁移；用户自定义同类规则保留并输出告警
- [ ] `codex` 缺失时非零退出且不改动任何文件；写后校验失败时自动回滚至修改前状态；`--dry-run` 不落盘且不创建备份
- [ ] Codex CLI 参考文档已更新至目标行为并标注版本 `0.174.0`，且未提及 `init-doc-lifecycle`
- [ ] 隔离测试环境中新增的 Codex 全局配置端到端测试覆盖上述全部场景并运行通过
