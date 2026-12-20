---
id: "01"
title: "停止向导和快捷命令读写 Git 忽略规则"
depends_on: []
---

# 01: 停止向导和快捷命令读写 Git 忽略规则

按 ADR-0008 从 cli/index.mjs 参数解析、wizard.mjs 步骤和预览、actions.mjs 确认、sync.mjs 的 prepare/execute 一直移除忽略策略、编辑计划、写入和结果计数，清掉失去用途的 cli/ignore.mjs 及调用。已有规则完全留给目标项目，连只读探测和迁移也不做。保留当前安装语义及确认保护，本单不改勾选模型。

## 验收

- [ ] 临时 Git 项目预置含旧规则和手写内容的 .gitignore 与 .git/info/exclude。用真实向导及快捷安装、卸载、更新、status 走通有效操作、无变更和取消。核对安装结果与两文件原字节，缺失时不新建。对 CLI 的文件访问加读取即失败的测试探针，覆盖两个路径并检查无间接规则查询。确认间只改规则不再使计划失败。
- [ ] --ignore exclude、--ignore=skip 等旧形式即使配 --yes 也在写前报错。向导无相关问题、预览或成功计数，整批一次确认默认否。快捷命令保留 --target、--host、分类范围及副本删除和替换保护，非终端 --yes 不能绕过该保护，显式 update 保留既有确认语义。
- [ ] 同步调整 ignore、plan、worktree-switch、update 测试及 acceptance.py 中受影响的调用、按键和断言，保留目标变动整批停止、冲突保留及替换恢复用例。

## 验证与边界

在装好依赖的临时项目和测试仓库中验证，运行 `npm test`，POSIX 上另跑 `python3 tests/skills-wizard/acceptance.py`。只操作测试夹具，不调整真实项目、用户全局目录或内部调试脚本。路径变化时按行为定位。若前置能力缺失、约定冲突或需额外授权，停止受影响部分，报告已查证据、影响与恢复条件，不代做其他工单。

[规格](../spec.md) · [领域术语](../../../docs/domains/skills-wizard/GLOSSARY.md) · [领域决策](../../../docs/domains/skills-wizard/adr/)
