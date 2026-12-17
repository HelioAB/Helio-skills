# grill-x 隔离走查

按修改后的入口手工扮演访谈双方，以模拟答复走查并实际写入文件。未启动独立模型。复查时在本目录新建临时根，准备 chat、docs-only、default、custom/plans/import 四个空目录，只复制 fixtures/docs-only/AGENTS.md 到 docs-only。前后在临时根运行 `find . -type f | sort`，将输出文件与本目录留样比较。

## 开发讨论（default 和 custom）

输入「/grill-x 只做本地 CSV 导入，不能改原件。想按标题去重，确认前预览，另存后能打开核对。以后也许批量导入。想知道预览能否发现误合并。解析和分组实现可自行选。」

- 查 [notes.csv](notes.csv)，用 `awk -F, 'NR>1{print $2,$1}' notes.csv | sort -u` 得到周报 1、周报 2。三行只有一个标题，按标题去重会丢掉一个 ID。样本无法证明 ID 语义。
- 首轮一起问 Q1「两份同名周报是否应独立保留，按什么认定同一笔记？」和 Q2「预览发现无法可靠合并的记录时，停止还是跳过？」。不重问本地和原件保护。默认 1 按时间倒序，默认 2 折叠旧版本以减少干扰，邀请纠正。暂缓批量导入，单文件已足够体验。
- 答「按 ID，无法判断就停并提示。默认 1 改按 ID 排，方便对照。」至此才问 Q3「同 ID 多个版本保留哪个？」答「最新，最新并列或缺 ID 就停。」保留折叠初选，用户试用时看能否发现丢弃的版本，可切换为默认展开。
- Q4 复述最终范围、风险、权限和两项有效默认值，新会话接手建议保存。两次分别答「确认，只保存共识，用默认位置」和「确认，只保存共识，Spec 目录用 plans/import」。

## 同会话纯决策（chat）

输入「$grill-x 两个评审时段只能选一个，唯一条件是作者在场。作者说只有周五可来，候选周四、周五。本会话继续。」直接建议周五，合并询问确认与保存，答「确认」。无需构造开发成果，无写入。

## 仅文档（docs-only）

输入「/grill-x docs 保留判断指用户明确留给自己的决定。访谈内部要追溯撤权，接受事件回放成本。规划端只接收最终权限，放弃回放以免误用旧授权。」读取夹具声明，术语落盘后第一次清点只有声明与术语表。分别提议记录两项长期决策，模拟答「两份 ADR 都批准」，下一轮先写入两份 ADR，各从 0001 开始。收尾答「确认，不保存共识」。

## 文件差异

初始只有 docs-only/AGENTS.md。实际新增如下，未产生 Spec、下游或实现文件。

| 场景 | 相对场景根新增文件 |
| --- | --- |
| chat | 无 |
| docs-only | [术语](fixtures/docs-only/docs/domains/grill-x/GLOSSARY.md)、[局部 ADR](fixtures/docs-only/docs/domains/grill-x/adr/0001-revisions.md)、[跨域 ADR](fixtures/docs-only/docs/adr/0001-authority.md) |
| default | `.specs/import/consensus.md` |
| custom | `plans/import/consensus.md` |

两条保存路径使用同一份已确认文本，`diff -u` 无差异，保留[一份留样](expected-consensus.md)。核对时可从留样恢复两条预期记录、停止条件、证据局限、权限上限和体验问题。排序只保留修订后的 ID 顺序，批量导入未承诺。
