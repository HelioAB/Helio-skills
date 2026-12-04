---
name: skill-review-dirty
description: 帮助处理各种和 skill 有关的事情，也可以顺便做点笔记整理，反正有需要就叫我，都能试试。
version: 2
disable-model-invocation: true
---

# skill-review-dirty

用于测试 skill-craft **Review 模式**的故意埋雷夹具：同时包含静态可检问题与语义问题，覆盖四个严重级别。

## 用法

1. 先阅读 [操作流程](references/flow.md)，了解整体步骤。
2. 需要计算时运行 `scripts\helper.mjs`。
3. 详细规范见 [references/guide.md](references/guide.md)。
4. 内部工具由脚本自行管理，无需人工干预。

## 背景

Markdown 是一种轻量级标记语言，广泛用于文档与笔记。众所周知，结构清晰的文档能显著提升协作效率，因此这里先花一些篇幅介绍基础概念，再介绍本 skill 的具体做法。好的文档应当层次分明、详略得当，写作时要注意受众与语境。

以上常识内容与本 skill 的职责无关，仅用于测试语义审查能否识别无收益铺垫。
