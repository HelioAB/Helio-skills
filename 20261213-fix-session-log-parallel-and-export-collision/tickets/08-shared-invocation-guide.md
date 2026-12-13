---
id: "08"
title: "统一三个后端的调用说明"
depends_on: []
---

# 08: 统一三个后端的调用说明

## What to build

使用者从一处了解查询命令的参数顺序，再根据宿主选择独立脚本。保留导出入口的独立用法，让使用者在原项目目录完成查询和导出。

## References

- [领域术语](../../docs/domains/session-log/GLOSSARY.md)
- [ADR-0001](../../docs/domains/session-log/adr/0001-shared-lib-with-per-backend-entrypoints.md)

## Acceptance criteria

- [ ] 入口只给出一份通用查询模板。每个后端仍能查到脚本文件名、宿主别名、日志识别方式、Locator 规则及特有选项。
- [ ] 从项目目录按说明使用含空格的 Skill 绝对路径，分别对三个后端的夹具执行摘要查询，结果与对应 CLI 帮助描述一致。
- [ ] 确认查询仍按原项目目录定位 current，默认导出仍落在项目的 session-logs 目录。查询和导出的参数顺序可清楚区分。
