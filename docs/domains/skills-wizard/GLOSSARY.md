# Skills Wizard

将本地 Helio-skills 仓库中已升格的 skill 分发到目标项目内的宿主目录，支持链接与独立副本两种安装方式。

## Language

### 分发范围

**Skill Catalog（分类清单）**:
集中定义分类及其与 skill 之间多对多关系的清单。
_Avoid_: manifest, registry, category config

**Source Repository（源仓库）**:
提供向导命令的本地 Helio-skills 克隆。同一克隆的多个工作树属于同一源仓库。

**Source Worktree（来源工作树）**:
**Source Repository** 中已检出分支、可为某个安装项提供内容的有效工作树。可选范围是该工作树中已升格的 skill，包括 main 中没有的 skill，不包括草稿。

**Target Project（目标项目）**:
本次分发所服务的项目。其根目录是所有 **Host Directory** 的共同路径边界，默认为启动向导时的工作目录。

**Host Directory（宿主目录）**:
**Target Project** 内供 coding agent 读取 skill 的目录。相对路径以项目根目录为基准。
_Avoid_: target folder, agent path

### 安装与归属

**Managed Link（托管链接）**:
**Host Directory** 中指向某个 **Source Worktree** 内同名已升格 skill 的链接。通过链接编辑的内容与源文件是同一份。

**Managed Copy（独立副本）**:
**Host Directory** 中与源文件相互独立、来源标记有效且归属于当前 **Source Repository** 的同名 skill 目录。副本的本地修改不会回写源仓库。
_Avoid_: 复制件, 托管复制件, local copy, snapshot

**Unmanaged Entry（非托管项）**:
向导无法认定为当前 **Source Repository** 所管理的安装项，包括 **Unmanaged Directory**、**External Link** 和 **Broken Link**。同名普通文件单独保护，不属于可替换的安装项。

**Unmanaged Directory（非托管目录）**:
无法认定为 **Managed Copy** 的真实目录，包括缺少来源标记、标记无效或属于其他 **Source Repository** 的目录。
_Avoid_: custom skill, foreign dir

**External Link（外部链接）**:
目标可解析，但未指向任何 **Source Worktree** 内同名已升格 skill 的链接。

**Broken Link（断链）**:
因目标缺失、路径失效或链接循环而无法解析的链接。

### 分类与选择

**Category（分类）**:
**Skill Catalog** 中按使用场景组织的一组 skill。同一 skill 可以属于多个分类。

**Desired Selection（目标选择）**:
用户希望所有选中 **Host Directory** 共同拥有的清单内 skill 集合。同一 skill 在各 **Category** 中共享一个勾选状态，在集合中只计一次。

**Category Selection State（分类勾选状态）**:
**Category** 中的 skill 被纳入 **Desired Selection** 的程度，分为未选、部分选中和全选。“全部 skill”以整个 **Skill Catalog** 为统计范围。

### 同步与更新

**New Installation（新增安装项）**:
**Desired Selection** 中的某个 skill 在某个所选 **Host Directory** 中尚缺的安装项。同一 skill 在另一个目录中可以已有 **Managed Link** 或 **Managed Copy**。

**Installation Mode Scope（安装方式应用范围）**:
本次选择的链接或独立副本方式所适用的安装项范围，分为仅 **New Installation** 和 **Desired Selection** 中的全部安装项。

**Copy Freshness（副本版本状态）**:
**Managed Copy** 记录的来源提交与其 **Source Worktree** 当前提交中，同名 skill 目录的版本关系。状态分为最新、可更新和版本未知，不表示副本与源文件的实际内容一致。

**Managed Ignore Block（托管忽略区块）**:
目标 Git 仓库中由向导维护、具有明确起止边界的一组安装路径忽略规则。
_Avoid_: auto-gitignore, exclude snippet
