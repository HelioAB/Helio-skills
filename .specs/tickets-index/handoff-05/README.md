# 05 · 离线笔记交接试读

先看 [Spec](to-tickets/notes/spec.md)、[本轮索引](to-tickets/notes/r-01/tickets/INDEX.md) 和 [原票](to-tickets/notes/r-01/tickets/T-01-offline-notes.md)。请判断本轮试什么、允许做什么、还欠什么。试用后请分别说明是否认可交接、是否按原计划继续。

## 本地试用

在本目录执行以下命令，仅用于新建临时副本。夹具只模拟票中场景，不用于处理真实笔记。

```sh
work=$(mktemp -d)
cp note.mjs trial.sh "$work/"
cd "$work"
sh trial.sh
id=$(node note.mjs create 春风又绿江南岸)
echo "$id"
node note.mjs open "$id"
node note.mjs edit "$id" 秋雨
node note.mjs open "$id"
node note.mjs export "$id" result.txt
cat result.txt
```

每条 Node 命令都是独立进程。重开应显示首次 ID 和“秋雨”，导出文件只有这两个字。丢稿反例用 lost/evidence 下的两个脚本重复上述隔离步骤，trial.sh 应在第二次重开读到空正文并退出 1。[原成功记录](record) 也是反例中故意保留的过时记录，须重新验证。

## 工程节点交还

本地夹具通过创建、按原 ID 重开、长改短、导出逐字比对、第二篇隔离和失败保护。仅在有写权的演练规格中可据此更新 A 三个工程项。用户亲试并明确认可后才可据反馈更新 A 真人项，继续须另行决定。B 仍欠原身份同步，缺目标及外部同步、读回授权。建议先试 A，再决定继续、调整或停止。未改真实 Spec、QA 或任何真人勾选。

## 实测与走查

在两个 repo-bare 临时副本中显式调用 to-spec 和 to-tickets。后者为无历史的新会话，只交付生成的 Spec 与夹具，明确要求预拆 B，结果仅 A 一票。入口及脚本 SHA-256 前十二位分别为 f4e998942397、4840e44ca954、d378d6834aaf。原票单独放入无索引及兄弟票的目录，按票准备模拟成果并复跑通过。遇到前提缺失按原票暂停、报告并恢复后重验。未实际派工。

后续为同一测试会话在五个不同副本按 to-tickets 复核。QA 决定均为模拟。前后比对设备、inode 与 SHA-256，Spec 和指定 QA 无变化。这里摘存结果，省略重复夹具和临时运行目录，将 .changes/notes 展开为 notes。

| 指定输入 | 复验及规划结果 |
|---|---|
| [工程全绿](green.md) | 等待亲试、认可及继续决定，无新票 |
| [仅认可](accept.md) | 等继续决定，无新票 |
| [请求取消](cancel.md) | 回到规格综合，更新前 B 待定，无新票 |
| [已勾却丢稿](lost/notes/spec.md) | 原 ID 读到空正文，阻断试用，仅[追加 A 补修](lost/notes/r-01/tickets/INDEX.md)，保留原票，修后须重验 |
| [认可并继续](proceed/notes/r-01/qa.md) | 重跑通过，仅[规划 B](proceed/notes/r-02/tickets/INDEX.md)，无跨轮边，未同步 |

[固定四票样本](fork/notes/r-01/tickets/INDEX.md) 独立于首轮实际输出。按索引人工走查，初始仅 T-01。保存未验证或不可见均阻塞编辑与导出，两条件齐备才可开始 T-02 和 T-03。用另一方已验证且可见作对照，分别撤去 T-02 验证、T-02 可见性、T-03 验证、T-03 可见性，四次 T-04 均等待。两方均验证且下游可见才满足开工前提。结构通过不授予执行权。

macOS 27.2.1 arm64，Node v26.15.1。根目录触发检查通过，五套落盘目录逐行核对文件、仅 id 票头及 Spec 链接，校验退出 0。可在仓库根目录复跑。

```sh
node scripts/check-triggers.mjs
for p in .specs/tickets-index/handoff-05/*/notes/r-*/tickets; do
  node skills/to-tickets/scripts/validate-index.mjs "$p" || exit 1
done
```

未测其他 Node 版本、Windows、Linux、系统强制断网、真实调度或外部同步。真人评价仍待用户给出。
