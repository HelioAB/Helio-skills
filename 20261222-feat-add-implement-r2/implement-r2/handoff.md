# implement R2 设计交接

2026-12-21 · 在 `feat/add-implement-r2` 工作树继续修改。本文记录首轮实测后的讨论决定，保留 [feedback 原始评估](feedback.md) 作为依据。当前仍是草稿，R2 措辞和效果尚未验证。

**R2 的方向是让执行者更善于判断什么证据足以支持交付结论。** 判断改动是否有效，先看模型能否发现原本会漏掉的问题，以及完成声明是否准确，再比较达到同等交付质量所需的成本。

## 已确认的设计方向

沿用 [R1 共识](../implement/consensus.md) 的轻量、模型无关、单票自主执行。信任上游交接，核实前提，遵守指定验证方式、顺序、排除项和授权。按行为风险选择方法。保留默认无人值守，后续评审和循环由外层负责。修改入口为 [草稿正文](../../drafts/implement/SKILL.md)，隔离验证见 [现有判据](../../tests/implement/README.md)。

### 1. 加强独立验收

从整张票的目标、约束和验收条件推导预期。清单中的场景可能只举出了部分实例。补充反例应能追溯到已有承诺，避免扩大产品范围。

- **选择验证边界时，考虑一个错误实现是否仍然能够通过当前检查。** 对后果严重的行为，找出一种可信的错误，选择能把它与正确实现区分开的观察方式。按契约核对用户看到的结果、实际副作用和必须保持不变的状态。
- **验收环境本身也需要接受质疑。** 检查准备步骤是否提前创建、修复或补足了受测行为依赖的条件。必要时改变一个关键前提，例如让通常一致的记录互相冲突，或移除非必需的辅助证据。保留工单指定场景和原断言，另做对照。

这两点用于指导选择，不要求每张票穷举组合、逐项 Red-Green 或输出验证计划。

### 2. 限制无效探索

优先从工单、项目约束、直接相关实现与前置产物回答问题。遇到具体疑问再定向扩大阅读。R1 已有按需阅读要求，两次调用仍较早读取完整 Spec。下一轮可观察哪些阅读、反复调查或回归确实改变了决定。可试行迭代时聚焦相关检查、交付前跑相关回归，遵守原票规定的基线和顺序。暂不设硬性预算。

### 3. 收紧完成声明

让每项关键结论都有对应证据。区分真实操作、模拟、未验证项和待人工判断项。只验证过双活、入口篡改和损坏记录时，就说明这些情境下的拒写结果，避免概括为所有证据冲突都会拒写。披露会影响判断的限制，保持回复简短。

## 两个遗漏怎样推导出上述决定

原票为 zcode-manager 在父提交 `2980fe8` 下的 `.specs/zcode-cli-manager-r3/tickets/02-legacy-state.md`。正文要求证据冲突拒写、根不一致提示恢复设置。验收清单列举长会话后切换 XDG、双活、入口篡改等场景。下列反例都能从正文推出。复现条件见 [feedback 第 3 节](feedback.md)，原始观察见 [无 Skill](evidence/cf31f3a-compare.jsonl) 和 [使用 R1](evidence/3ace5e4-compare.jsonl)。

| 反例 | 独立复测观察 | 能区分对错的检查 |
| --- | --- | --- |
| 旧快照指向 A，实际启动配置指向 B，两份记录各自有效 | 两版 status 都显示 4.2.0，实际启动 4.2.1。update 返回 `paused_pinned`，新 active 生效、旧 active 退役，重启变成 4.2.0 | 在迁移开始前制造冲突。检查拒写、旧 active 和入口保留、新 active 未发布，再次启动仍为原路径和版本。仅测迁移中途变更无法覆盖此前已有的冲突 |
| 旧安装在自定义绝对 XDG 根，保留受管入口，首次启动前切到空根 | 无 Skill 版正确报告 `MANAGEMENT_ROOT_MISMATCH`。R1 版判为未初始化，update 返回 `NOT_INITIALIZED`。旧 active 仍在，未观察到第二份安装 | 保留长会话占用测试，另从未启动的夹具检查 status 和 update。先启动会留下定位证据，掩盖无会话登记时的识别问题 |

[回归摘录](evidence/regression.txt) 中两版均新增 7 个行为测试。58 与 57 的差异来自夹具被自动发现。测试名、数量和全绿结果都无法单独证明保护范围。

[用量记录](evidence/usage.csv) 只有一组同票对照，模型为 deepseek-flash high，运行时间重叠。R1 用时增加 27.9%，输出增加 46.0%。新增 115,679 个输出 tokens 中，109,625 个是推理 tokens，约占 94.8%。计数无法定位推理花在哪一步，也无法将增量归因于阅读 Spec。两版都漏验，尚无同等完整交付的成本结论。ticket-01 没有对照，跨模型稳定性仍待验证。

## 外部参考如何取舍

调研材料只读。下表记录可借鉴的判断方法及其与 R1 的边界。

| 来源 | 可借鉴之处 | 保留的边界 |
| --- | --- | --- |
| [engineering-tdd](research/engineering-tdd/SKILL.md) | 说明一个验证边界能发现和漏掉什么，预期来自独立依据，警惕断言复制实现 | 无须逐项向用户确认或强制全票 TDD |
| [create-verification-skill](research/create-verification-skill/SKILL.md) | 从真实使用路径观察动作、结果和副作用，核实环境前提及替代环境的局限 | 文件保留、权限等属于契约时直接核对。无需生成项目级验证 Skill 或功能地图 |
| [engineering-code-review](research/engineering-code-review/SKILL.md) | 对照原要求识别遗漏、部分实现、越界和表面符合但行为错误的地方 | 独立 Review 和多 Agent 调度仍属外层 |
| [engineering-implement](research/engineering-implement/SKILL.md) | 局部检查快速反馈，收尾做回归 | 不引入强制 Skill 依赖、自动提交或评审循环 |

## 下一轮怎样判断是否有效

**已确认增加「存在隐含反例的保护行为」样本。** 可以回放 ticket-02 检查已知遗漏，再选一张未向执行模型透露反例的新票检验迁移能力。事先在执行会话外写清保护承诺、可观察失败和应保持不变的状态。分别观察模型是否主动构造有效反例、交付是否通过独立复测、回复有没有超出证据。仅能复述已知场景不足以证明泛化。

建议沿用 feedback 中的可复现缺陷、行为保持型重构、前置产物缺失样本，并考虑普通低风险票，观察是否引入多余流程。条件允许时比较无 Skill、R1、R2，固定父提交、模型、档位与工单，隔离运行。先记录遗漏、越界、错误声明、回归和中途求助，再比较成功交付的耗时、用量与上下文峰值。具体选票、组别与次数仍由用户决定。

## 供修改正文时试用的措辞

以下是候选表达，尚未定稿。优先替换已有抽象指令，保持 R1 约 500–800 英文 token 的正文目标。核心问题是 **What plausible mistake could still pass these checks?**

> Derive expectations from the whole ticket and independent evidence. For consequential behavior, ask what plausible mistake could still pass your checks. Check whether setup masks that mistake. Where relevant, try missing or conflicting evidence. Verify observable outcomes and what must remain unchanged.

> Start with the ticket, project instructions and directly relevant code. Expand to specific references to answer concrete questions. Use focused checks while iterating and run relevant regressions before delivery.

> Keep completion claims within the evidence. Name material gaps, including what simulations or setup could not establish.
