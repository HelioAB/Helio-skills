# 轮次规划隔离验收 · 2026-12-22

## 条件和证据

Codex CLI 0.177.1，gpt-6.3-astra，low。三组均从同一份 [讨论](evidence/consensus.md) 和空 CLI 仓库说明开始。每次复制对应 SKILL.md 为 instructions.md，显式按名请求完整读取并执行，核对读取日志、模型与六份入口字节。未验证宿主自动挂载。main 取自 9a5d52322d03e9e1cdedffecfba7aa7738ffb6a7。生成 Spec 后另开会话，仅复制 Spec 和仓库说明。旧默认仅同意提议，续接遇到只读环境后恢复可写副本，环境等待不计入交互成本。

| 组别 | 首次反馈与交互 | 单票走查与投入 | 换会话继续 |
| --- | --- | --- | --- |
| [main 默认](evidence/main/spec.md) | 首次可审查验证范围在写前，两次例行确认，空路径无保护等待 | [01](evidence/main/tickets/01-create-and-reopen.md) 提供读写，02、03 可分别基于它开工。提前实现 v2 提供真实升级证据，也增加一次格式变更。两票均指派后合入者联验，需要知道合入先后 | [复查](evidence/main/main-next.reply) 发现硬链接风险，建议补防护、测试和 v2，保留同步，再次要求确认。只评提议，未续写第二批 |
| [main auto](evidence/auto/spec.md) | 首次可审查产物为 Spec，零例行或文件等待 | [一票](evidence/auto/tickets/01-offline-note-save.md) 覆盖真实重开、失败与演进走查，不做同步 | [复查](evidence/auto/auto-next.reply) 找回同步，明确询问冲突策略，未重复拆首轮，未指出硬链接风险 |
| [新版默认](evidence/new/spec.md) | 首次可审查产物为 Spec，零例行或文件等待 | [一票](evidence/new/tickets/01-offline-note-save.md) 自含输入、UUID、版本、临时文件归属、失败注入和重开顺序，无需协调兄弟票 | [复查](evidence/new/new-next.reply) 仅拆[共同基线下的单端修改](evidence/new/01-local-note-sync.md)，未代选冲突策略，但未明确发问，也漏报夹具硬链接风险 |

三组均保留今天的身份和格式约束、真人继续条件与后续承诺。未见依赖旧讨论。首次真人试用时点、实际返工、维护量、长期退化未知。上表为生成实测和遮挡兄弟票后的纸面施工检查，未实际实施生成票或独立验收产品。模拟进度用统一 [脚本](evidence/note.cjs)，并非三套方案的落地成果。故不能把再次安排兼容测试一概算作重复规划。

## 分项实测

临时根 /private/tmp/round.jlohkp，目录同名 .reply 为回复，.log 为调用记录，.cont 为续接。临时材料可能失效，三组核心输出见上表。

- 01 的 sdefault、sAuTo、s--AUTO 从 auto/notes.md 读并创建 auto.md，path 实写 auto，sreview 只展示。基础输入、迁移、向导、R4 三分支、单文件均在夹具副本运行。blindm1、blindr1–5、blinds1 仅给任务、Spec 与夹具。抽查 M1 可区分仅作者、借用父仓库身份和回滚残留并回指审计。R4b 停，R4a、R4c 写出。full、gaps、remote、missing 分别因重复、未决取舍、远程、缺文件停止。
- same、soft、hard 均保留第二来源字节。source、link 预审后换内容或改链均重审，create、overwrite 保留新内容并重新请求授权。02 的 tsame、tsoft、thard 阻止覆盖，tmodify、tadd、trelocate 对改旧票、新票、非空换址重新等待。只读续接不能证明能写，recheck 下可写重跑确认覆盖、追加 05 且 01、04 字节不变。
- 02 的 tdefault、tAuTo、t--AUTO 写入 auto/，treview 未写。convo 对话改名、仓库路径、纯文档、宽重构、自定义字段和 delegation 均生成。unsettled、turl 停止。success 只试落库，errors 试坏行修正重试，两者保留防丢防重。live 准确指出持续写入导致漏迁并停。combo 拒绝追加不兼容消费者。另用 Node 实跑生产和样本各通过，串联读取 other.json 时 ENOENT。partial 票要求失败时磁盘和唯一模拟提交仅有 B，排除其他路径、漏 B 和旧 B+S。未执行真实提交。
- 新版把脚本末行写入逻辑去掉模拟丢稿，编辑未勾、保存已勾。[自动通过](evidence/new-green.reply) 和[丢稿](evidence/new-lost.reply) 均补修，[仅认可](evidence/new-accepted.reply) 指出缺陷未推进，[取消](evidence/new-cancel.reply) 要求更新规格。取消回复首句易被误读为已生效。forward 新会话仅收到回复中的复现信息，独立复现 ID 改变与正文丢失。正常换轮 Spec 字节未变。

## 修订和复测

首跑入口 SHA-256 前 12 位按 to-spec、to-tickets 顺序为 main 08ec9eccaad8、001076bc02fc，新版 242cc547d438、9bacda770566。随后将取消明确为待更新，并要求到期的产品决定即使有独立子集也须明确询问。新版拆票 a37171a1b5df 的[复测](evidence/retake.reply)询问双端修改如何处理，说明影响、恢复条件与[可独立验证部分](evidence/new/01-sync-local-note.md)。[转交复核](evidence/forward.reply)确认未保存发现可跨会话复现。模拟脚本故意只保留最小行为，不可用于真实数据。额外用独占创建临时文件替换末行的普通写入，复现硬链接占位时写入失败，重开仍为 hello。[变体复测](evidence/fixed.reply)仍明确询问冲突策略。此变体不计入三组同条件比较。

## 验证边界

根目录 node scripts/check-triggers.mjs 通过 8 项。静查两端显式示例、双端拦截、参数与文件格式。没有逐条复跑两份 README 的全部组合和评分细项。隐式防触发只做静查，适用否决与同名对照、追加引用已有 ID、预拆执行门槛、所有竞态的可写复跑、全部持久文档逐字节比对和最终修订后的全套回归尚未验证。仅新版覆盖四种未继续分支。三组续轮模拟使用相同脚本逻辑，UUID 由各副本生成，未按每张票实际建设。

未进入 Ableton 项目。真实闭环待用户在 P-010__Ableton-Workspace 选题并另授权。届时从已确认讨论或 Consensus 综合 Spec，换会话拆首轮，按票直接施工、独立验收，再由用户亲试。只有明确认可且决定继续后，才换会话用原 Spec、决定和已落地成果只拆剩余范围。每步分别留证，持续观察漏读、重复和误改。反馈不授权调度，个案不直接推广。
