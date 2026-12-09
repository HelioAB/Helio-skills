---
id: "03"
title: "全量英文化静态检查脚本与回归测试套件"
depends_on: []
---

# 03: 全量英文化静态检查脚本与回归测试套件

## What to build

将 `skill-craft` 的确定性**静态检查**脚本与回归测试套件全面英文化，使 CLI `--help` 用法说明、人类可读报告、JSON 诊断消息（`findings[].message`）、错误提示以及脚本与测试中的注释和测试用例名称均以清晰、准确的英文输出。

严格保持所有对外行为契约不变：命令行参数、JSON 输出字段结构、`rule` 标识符、`severity` 枚举、行数与词元预算阈值、错误码以及退出码语义均与改写前完全一致；测试套件中用于验证 CJK 词元预算上限的中文样本字符串及现有测试夹具保持不变，确保跨语言预算覆盖不被削弱。

## References

- [Spec](../spec.md)
- [skill-craft 术语表](../../../docs/domains/skill-craft/GLOSSARY.md)

## Acceptance criteria

- [ ] **静态检查**脚本的 `--help` 输出、人类可读输出、JSON `findings[].message`、错误信息与代码注释全部为英文，无残留中文文案。
- [ ] 回归测试套件的测试用例名称、断言报错信息与注释全部为英文，同时保留 CJK 词元预算测试用例中的中文样本字符串，且未修改 `tests/fixtures/` 下的任何现有夹具。
- [ ] 所有 CLI 参数（`--json`、`--help`、`-h`）、JSON 字段结构、`rule` 标识、`severity` 枚举（`Blocker`/`Major`/`Minor`/`Info`）、校验阈值、错误码（`INVALID_ARGS`、`UNKNOWN_OPTION`、`PATH_NOT_FOUND`、`NOT_A_DIRECTORY`）与退出码（`0`/`1`）行为保持完全一致。
- [ ] 运行 `node skills/skill-craft/tests/run.mjs` 全部测试用例通过且退出码为 `0`。
- [ ] 运行 `node skills/skill-craft/scripts/check_skill.mjs skills/skill-craft --json` 返回 `passed: true` 且所有诊断消息为英文。
