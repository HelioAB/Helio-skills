# init-doc-lifecycle

围绕个人文档**三件套**约定工作的上下文：一次建好三层目录，负责阶段性过程产物的归档，以及可选的门禁加固。

## Language

**三件套**：
项目文档按生命周期分成的三层目录约定：`docs/`（持久层，术语表与 ADR）、`.specs/`（阶段层，只存在于开发分支）、`.scratch/`（丢弃层，不入库）。
_Avoid_: 文档目录、docs 三件套

**阶段产物**：
某个需求在开发分支内产生的 Spec、tickets、research、prototype 及多轮 QA 迭代记录，存放在 `.specs/`，合入主干前必须归档并删除。
_Avoid_: 过程文件、临时文档

**只读孤儿分支**：
名为 `meta/specs` 的本地分支，只用于存放已归档的阶段产物，不与代码分支共享历史，默认不推送。
_Avoid_: 归档分支、backup 分支

**门禁加固**：
防止阶段产物进入主干的可选保护，分本地 pre-commit 与 GitHub 侧（Squash Merge 限制、CI 阻断）两类；前者默认安装，后者按项目显式开启。
_Avoid_: 双层门禁、trunk guard
