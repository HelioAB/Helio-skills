# to-spec

将已收敛的讨论或自足文档综合为支持独立交接的本地阶段性规格。只做综合与质检，不补全设计，不做需求访谈，也不直接交互外部 issue tracker。

## Language

**Spec**:
由已收敛决策与代码库理解综合而成的本地阶段性任务规格文档，以 **Initial Publish Body** 形态描述外部行为与 **Verification Boundary**，保留影响后续判断的设计理由，支持 **Independent Handoff**。对应工作合并后即可删除，绝不作为 **Durable Decision** 的唯一载体。
_Avoid_: PRD、永久设计文档、Issue 副本

**Independent Handoff**:
接手者仅凭 **Spec** 及其声明的可访问材料即可拆票、开发和验收，也能依据关键取舍、授权边界和可继承的原则继续讨论相邻问题，判断哪些约束已定、哪些仍可调整。
_Avoid_: 会话复刻、问答归档

**Durable Decision**:
生命周期超过单个任务、需要在后续变更中持续生效的领域术语或架构决策，归属项目 `GLOSSARY` 或 `ADR`，而非只存在于阶段性的 **Spec** 中。
_Avoid_: 长期备注、规格内联决策

**Decision Gap**:
当前交付必需、无法从既有决定或明确委托中解决的关键问题。约束与权限充分时，**Spec** 可将明确委托的工程设计交给 to-tickets 完成；若当前交付物本身要求定稿契约，仅有委托仍构成缺口。
_Avoid_: 待追问项、访谈问题

**Redundancy Check**:
生成 **Spec** 前按领域概念（而非请求措辞）检索代码库的前置质检，用于确认目标行为是否已被实现。
_Avoid_: 关键词搜索、重复度检查

**Prior-Rejection Check**:
生成 **Spec** 前检索相关 `ADR` 与排除记录的前置质检，用于确认该需求是否曾被明确拒绝。
_Avoid_: 历史回顾、负面检查

**Verification Boundary**:
落盘前唯一需用户确认的验证范围与方式——对可执行代码改动指尽量高层、数量最少（理想为 1 个）的测试接缝，对纯文档/Skill/配置等非代码改动指验收与评估边界。
_Avoid_: 单测清单、实现细节测试

**Contract Anchor Path**:
本身即属于变更契约的具体文件路径（如定向改造的规范文档、配置文件或特定 skill 文件），因而允许出现在 **Spec** 的实现决策中；与之相对的是易随重构失效的内部代码路径。
_Avoid_: 逐文件施工清单、内部实现路径

**Initial Publish Body**:
本地 **Spec** 的纯净 GitHub Flavored Markdown 形态（H1 标题加章节正文，不模拟标签与多人回复线程），可直接由外部脚本或 skill 原样发布为 GitHub Issue 的初始正文。
_Avoid_: 本地 Issue 镜像、本地评论线程
