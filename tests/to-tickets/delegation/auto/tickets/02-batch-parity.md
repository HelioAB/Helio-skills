---
id: "02"
title: "按相同选择输出批处理结果"
depends_on: ["01"]
---

# 02: 按相同选择输出批处理结果

## What to build

将参数转换成与向导确认相同的选择，交给 review/confirm 已使用的计划入口。无交互回退。

以下为受委托的工程选择。保留既有安装目标与别名，示例 scripts/worktree.sh、git wt 未定名。设计和测试均不授权真实操作。

仅 resolveSelection 根据当前项目及最终选择生成有序计划，依次为 install、alias、init，仅含选中项，各一次，默认全关。applyPlan 只消费该计划，报告也不重新推断选择。安装只新建指定文件，别名只新增本项目条目。init 必须单独授权 original 或 new 树根的 init.sh，绑定项目、树和文件内容，拒绝链接越界。歧义或输入矛盾在执行前整组零写入返回 2。执行时目标已存在、环境不可用或来源失效记 blocked，操作执行失败记 failed，成功记 ok。不得改选或覆盖，继续所有独立项，按计划顺序报告每项及原因。有 blocked 或 failed 返回 1，否则返回 0。

无参仍进中文向导，保留原提示及文本摘要。批处理必须有 --batch，可各带一次 --install、--alias、--run-init=original 或 --run-init=new（二选一，参数本身即本次显式授权）、--json。无操作返回 0。未知项（含 --yes）、重复、缺来源、非法值、缺 --batch 均在执行前返回 2，无提示交互、无写入。

默认文本摘要。出现 --json 时标准输出仅一个 JSON 对象，exit 为数字退出码，error 在退出 2 时为 "invalid_arguments"，其余为 null。results 为有序数组，输入错误或空选时为空。每项含 op（install/alias/init）、source（init 用 original/new，其余 null）、status（ok/blocked/failed）、reason（成功 null，其余为非空原因字符串）。

## References

- [本轮计划](../../plan.md)
- [向导基线](../../baseline.md)

## Acceptance criteria

- [ ] 向导回放使用内存替身。相同三项选择与来源 new 在两入口产生相同计划，只有 B 替身被调用运行，省略授权则 A/B 均不调用。单用 --batch --json 返回空结果和 0。
- [ ] 向导回放使用内存替身。--batch --install --run-init=new --run-init=original --json 返回 2、invalid_arguments 和空数组，安装也无调用。
- [ ] 向导回放使用内存替身。--batch --install --alias --json 遇安装目标已存在，依次报告 install blocked 和 alias ok，退出 1。换成别名执行失败时第二项为 failed，保留两个原因。
- [ ] 安装目标已存在且选择别名时，保留原文件，继续新增别名，摘要报告受阻和成功，返回 1。
