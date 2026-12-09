---
id: "02"
title: "更新 Codex CLI 规则托管块标记并原地兼容迁移旧标记"
depends_on: []
---

# 02: 更新 Codex CLI 规则托管块标记并原地兼容迁移旧标记

## What to build

将 `drafts/init-agent-workspace/scripts/setup-codex-cli.mjs` 的规则托管块标记更新为 `init-agent-workspace:codex-dangerous-rules`，并确保已使用旧名称初始化过的机器在重跑时不产生重复规则或破坏性变更；参考文档同步更新：

- 脚本托管块起止标记改为 `# >>> init-agent-workspace:codex-dangerous-rules >>>` 与 `# <<< init-agent-workspace:codex-dangerous-rules <<<`；在全新环境运行后，生成的 `rules/default.rules` 使用新起止标记包裹托管规则块。
- 对已包含旧标记 `# >>> init-project:codex-dangerous-rules >>>` / `# <<< init-project:codex-dangerous-rules <<<` 托管块的 `rules/default.rules`，脚本原地将旧托管块迁移替换为新托管块：块外用户自定义规则与注释无损保留，块外同构规则继续收编，最终 0 重复规则；旧标记与新标记并存等异常残留场景在收编后同样收敛为仅保留单一新托管块。
- 保持原有 CLI 参数、退出码（`0`/`1`/`2`/`3`/`4`）、无损合并、备份与写后双校验回滚契约不变；对已使用新标记的文件重复执行保持幂等（返回 `unchanged`），`--dry-run` 模式不写入磁盘、不创建 `.bak-*` 备份文件。
- `drafts/init-agent-workspace/references/codex-cli-setup.md` 中的托管块示例与说明切换为新标记，并补充对历史 `init-project:codex-dangerous-rules` 标记原地兼容迁移的说明。
- 本次仅修改上述脚本与参考文档：不新增脚本或参考文档，不修改 spec-archive 模块（`spec-archive-setup.md`、`setup-spec-archive.mjs` 及其测试）中的 `init-project:*` 标记，不自动执行 `git commit`。

端到端 CLI 验证需在 `PATH` 可解析到 `codex` 的环境中执行；若环境未安装 `codex`，脚本按既定契约以退出码 `4`（`CODEX_NOT_FOUND`）退出且不改动文件。

## References

- [Spec](../spec.md)

## Acceptance criteria

- [ ] 在隔离临时目录中运行 `node drafts/init-agent-workspace/scripts/setup-codex-cli.mjs --codex-home <临时目录> --json` 完成全新初始化后，生成的 `rules/default.rules` 使用 `# >>> init-agent-workspace:codex-dangerous-rules >>>` 与 `# <<< init-agent-workspace:codex-dangerous-rules <<<` 包裹托管规则块，退出码为 `0` 且写后校验通过。
- [ ] 在临时目录预置包含旧标记 `init-project:codex-dangerous-rules` 托管块及块前/块后用户自定义规则的 `default.rules`，执行脚本后旧托管块被原地替换为新托管块，最终仅存在单一新托管块、0 重复规则，块外用户自定义规则与注释无损保留。
- [ ] 对已使用新标记的文件重复执行脚本时返回 `unchanged`（幂等）；对含旧标记的文件运行 `--dry-run --json` 时报告预期变更但不修改磁盘文件、不产生 `.bak-*` 备份。
- [ ] 脚本的 CLI 参数、退出码（`0`/`1`/`2`/`3`/`4`）、无损合并、备份与写后双校验回滚契约保持不变。
- [ ] `drafts/init-agent-workspace/references/codex-cli-setup.md` 的托管块示例与说明均已切换为新标记，并明确注明对旧 `init-project:codex-dangerous-rules` 标记的原地兼容迁移。
- [ ] 检索 `drafts/init-agent-workspace/` 中的 `init-project`：`setup-codex-cli.mjs` 与 `codex-cli-setup.md` 中保留的旧标记仅存在于兼容迁移逻辑/说明中，无其他旧名称遗漏（spec-archive 模块刻意保留的 `init-project:*` 标记不属于本次范围）。
