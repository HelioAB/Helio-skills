---
id: "09"
title: "验证 Claude Code 特殊输入的识别边界"
depends_on: []
---

# 09: 验证 Claude Code 特殊输入的识别边界

## What to build

让会话复盘能区分真实提问、命令包装和 Harness Injection。用脱敏日志片段或等价的最小夹具覆盖容易混淆的输入，发现误判时修正分类。

## References

- [领域术语](../../docs/domains/session-log/GLOSSARY.md)

## Acceptance criteria

- [ ] 覆盖字符串及混合内容块。普通 HTML、XML、引用命令标签的提问均保留，工具结果、命令包装和宿主注入不进入 user 视图。
- [ ] 针对已有样本未覆盖的命令包装形式补充正反例。对内容相似的真实提问与宿主记录标明可用于区分的证据，记录无法区分的情况。
- [ ] 在相同裁剪和可见性条件下，summary 的用户请求计数与 user 的文本、完整文本、NDJSON 和导出视图一致。保留事件可按原编号回查。
- [ ] 斜杠命令仍可开启 Current Turn，附随注入不另起一轮。包含当前轮次后可在 transcript 查到命令和注入，user 仍过滤两者。
