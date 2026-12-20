# ZCode Manager 个人 CLI 管理器设计方案

**项目** `P-006__zcode-manager` · **设计稿** v0.1 · **日期** 2026-12-15 · **状态** 待构建验证

本文定义 macOS 上从官方源码构建和管理 ZCode CLI 的方案。文中的管理命令、输出、目录和版本号示例用于说明预期行为，尚未实现。实际开发从第 12 节的 Phase 0 开始。

## 1. 使用目标与范围

用户只需在项目目录输入 `zcode` 即可进入终端交互界面（TUI）。安装、更新和卸载由独立命令 `zcode-manager` 完成。

```bash
zcode-manager install          # 首次安装默认选用最新正式 Release
zcode                          # 在当前目录启动
zcode-manager check            # 查询当前渠道是否有更新
zcode-manager update           # 构建并验证新版本，成功后切换
zcode-manager rollback         # 离线回退到上一版本
zcode-manager uninstall        # 移除所有受管 CLI 版本，保留管理器
zcode-manager uninstall --self # 同时移除管理器
```

首版支持 macOS Apple Silicon 和 Intel。安装在用户目录，无需 sudo、Homebrew 或全局 npm 安装。仅运行 CLI 及其依赖的构建任务，不构建 Web、完整发行包或 SEA 单文件程序。此入口不提供统一发行包的 `zcode --web` 功能。

管理器不修改上游源码、不自动升级系统工具链、不运行后台更新任务。账号、模型、凭证、会话和插件均由 ZCode 管理。所有卸载模式都保留 `~/.zcode/`，不提供删除用户数据的 `purge` 命令。

## 2. 上游约束与待验证假设

以下内容基于 2026-12-15 的仓库核查。安装时应重新读取目标提交的文件，不能把本文版本号硬编码为最新版本。

| 上游依据 | 核查结果 | 设计影响 |
|---|---|---|
| [CLI README](https://github.com/zai-org/ZCode/blob/main/apps/zcode-cli/README.md) | 官方提供独立 CLI 构建和诊断命令 | 从仓库根目录执行，保留 pnpm 过滤器中的三个点 |
| [mise.toml](https://github.com/zai-org/ZCode/blob/main/mise.toml) | 当时指定 Node.js 24.14.0、pnpm 10.33.2 | 每个版本单独检查工具链 |
| [根 package.json](https://github.com/zai-org/ZCode/blob/main/package.json) 与 [工作区配置](https://github.com/zai-org/ZCode/blob/main/pnpm-workspace.yaml) | 根 prepare 包含 husky 和 build:cua，工作区覆盖多个平台 | 只构建 CLI 仍可能下载额外依赖并执行准备任务 |
| [CLI 构建脚本](https://github.com/zai-org/ZCode/blob/main/apps/zcode-cli/packages/cli/scripts/build.mjs) | 入口旁有运行资源，koffi 等依赖需动态加载 | 每个版本保留工作区、依赖和构建产物，不能只复制 zcode.cjs |
| [CLI package.json](https://github.com/zai-org/ZCode/blob/main/apps/zcode-cli/packages/cli/package.json) | 子包为 private，版本为 0.1.0 | 产品版本读取根 package.json |
| [GitHub Releases](https://github.com/zai-org/ZCode/releases) | 核查时最新正式 Release 为 v4.0.0，main 的产品版本为 4.2.0，未找到 v4.1.2 和 v4.2.0 同名标签 | 正式发布与主分支独立跟踪，不拼接猜测标签 |

官方基线流程如下，供开发验证使用。

```bash
pnpm install --frozen-lockfile
pnpm --filter @zcode/cli... build
node apps/zcode-cli/packages/cli/dist/zcode.cjs doctor --json
```

首版按官方方式安装工作区依赖。可在构建子进程中试用 `HUSKY=0`，验证其对 prepare 的影响。避免直接启用 `--ignore-scripts`，以免原生模块缺少必要的安装步骤。过滤安装、减少跨平台资源和精简产物须在基线验证后逐项测试。

## 3. 架构与项目组织

```text
zcode ────────────► current ──► versions/<安装 ID>/
                                    ├── runtime/node
                                    └── source/.../dist/zcode.cjs

zcode-manager ──► 解析目标提交 ──► 隔离构建 ──► 健康检查
                       │                          │
                       └── 状态、日志、操作锁 ◄───┴── 激活或恢复
```

启动器使用 macOS 自带 Bash 3.2 可运行的语法。管理逻辑采用 Node.js ESM、内置文件系统接口、子进程、网络接口及 node:test，不引入第三方 npm 运行依赖。管理器拟支持 Node.js 22 及以上，构建 ZCode 另按目标提交检查。Git 用于获取源码，GitHub REST API 用于解析正式版本，pnpm 用于安装依赖和构建。

建议的源码仓库布局如下。安装时复制管理器所需文件，使日常命令不依赖开发仓库的位置。

```text
zcode-manager/
├── README.md、DESIGN.md、CHANGELOG.md、LICENSE
├── package.json
├── install.sh、uninstall.sh
├── bin/
│   ├── zcode
│   └── zcode-manager
├── src/
│   ├── cli.mjs、config.mjs、paths.mjs、environment.mjs
│   ├── github.mjs、git.mjs、versions.mjs
│   ├── builder.mjs、validator.mjs
│   ├── state.mjs、lock.mjs、logger.mjs、errors.mjs
│   └── commands/               # 各子命令的参数处理与流程编排
├── templates/config.json
├── tests/                      # 单元测试、集成测试和 fixtures/
└── docs/                       # 后续补充命令手册、排障指南
```

## 4. 安装布局与文件归属

默认目录如下。数据、状态、配置和缓存分别支持 XDG_DATA_HOME、XDG_STATE_HOME、XDG_CONFIG_HOME、XDG_CACHE_HOME。命令目录默认使用 `~/.local/bin`。

```text
~/.local/bin/
├── zcode                       # 独立 Bash 启动器
└── zcode-manager               # 管理入口
~/.local/share/zcode-manager/
├── manager/                    # 已安装的管理器程序
├── versions/
│   └── 4.0.0-6d86cdaa161f/
│       ├── source/             # 工作区、node_modules 和构建产物
│       ├── manifest.json       # 身份、来源、工具链和构建状态
│       └── runtime/node        # 指向构建时使用的 Node 可执行文件
├── current  -> versions/<当前安装 ID>
└── previous -> versions/<上一安装 ID>
~/.local/state/zcode-manager/
├── state.json                  # 渠道、固定状态、未完成事务
├── history.jsonl               # 操作记录
├── locks/
└── logs/
~/.config/zcode-manager/config.json
~/.cache/zcode-manager/
├── downloads/
└── metadata/
~/.zcode/                       # 用户数据，管理器不拥有
```

版本目录在最终路径直接构建，避免移动后绝对路径或软链接失效。只有通过验证的版本才能标记为 ready 并激活。管理器记录自己创建的入口、目录和 Shell 配置区块，卸载时核实归属。

## 5. 命令契约

| 命令 | 预期行为 |
|---|---|
| `zcode-manager --help`、`--version` | 显示管理器帮助或自身版本 |
| `install` | 首次按配置选择渠道，同一提交已健康安装时复用 |
| `install v4.0.0`、`install --commit <完整 SHA>` | 解析指定标签或提交，安装并固定 |
| `install --channel main` | 安装官方主分支当前提交，后续跟踪 main |
| `status` | 显示产品版本、提交、渠道、固定状态、工具链、当前与上一版本 |
| `check` | 只查询远端元数据，不下载源码或改变安装 |
| `update` | 跟踪当前渠道；固定时提示如何恢复跟踪 |
| `update --channel stable` 或 `--channel main` | 显式选择渠道，成功后解除固定 |
| `update --force` | 给目标提交创建新的独立构建，禁止原地覆盖当前版本 |
| `list [--size]` | 列出已安装版本、短 SHA、渠道、状态和可选目录大小 |
| `use <版本号或提交前缀>` | 切换到唯一匹配的健康安装并固定，歧义时列出安装 ID |
| `rollback` | 离线交换当前和上一版本，成功后固定版本 |
| `remove <安装 ID>` | 删除指定非当前版本，若涉及 previous 须明确提示回滚能力将丢失 |
| `clean [--keep 3]` | 清理失败构建、过期缓存和超出保留数的闲置版本 |
| `clean --cache` | 只清理管理器自有缓存 |
| `doctor` | 检查环境、命令来源、版本、状态、锁及启动能力 |
| `doctor --fix` | 仅修复能确认归属和预期目标的链接、状态等 |
| `uninstall` | 移除受管 CLI，保留管理器，允许再次安装 |
| `uninstall --self` | 同时移除管理器和自有配置、状态及缓存 |

全局选项包括 `--help`、`--verbose`、`--json`。修改类命令支持 `--dry-run`，只展示计划，不写日志、缓存、锁或安装目录，不执行构建。JSON 模式的标准输出仅包含结构化结果，进度和错误说明发往标准错误。

## 6. 版本解析与工具链

| 渠道 | 解析方式 | 更新条件 |
|---|---|---|
| stable（默认） | 查询官方最新正式 Release，解析真实 tag_name，再解析到提交 | 新正式版本可用；同名标签指向不同提交时报告异常 |
| main | 解析官方 refs/heads/main | 完整提交 SHA 发生变化 |
| pinned | 用户指定的标签、提交或已安装版本 | 只在用户显式切换时改变 |

远端固定为 `https://github.com/zai-org/ZCode.git`。解析后锁定完整提交，检出后核对 HEAD。查询失败时报告原因，禁止自动降级或切换渠道。

安装 ID 默认为 `<根版本号>-<SHA 前 12 位>`。短 SHA 冲突时延长前缀，强制重建同一提交时另加构建序号。清单始终保存完整 SHA。版本比较按语义版本规则处理，不按字符串排序。

从目标提交的 mise.toml、根 package.json 和 pnpm-lock.yaml 检查工具链声明与锁文件。默认严格匹配指定版本；文件缺失、声明冲突或工具不兼容时列出要求与检测值，停止构建。不要直接执行任意仓库配置来获取版本。

解析 Node.js 实际可执行文件并记录路径，避免将版本管理器的动态 shim 当作固定运行时。构建时让 pnpm 子进程优先使用选定 Node.js。若该运行时日后被删除，启动器提示运行 doctor，管理器不得静默切换到未知版本。

## 7. 安装、更新与回滚

### 7.1 引导安装

在管理器仓库根目录运行未来的 `bash install.sh`。脚本检查系统、管理器所需 Node.js、目标目录可写性及命令冲突，复制管理器并注册入口。已存在的外部同名命令应显示来源并停止覆盖。

若命令目录不在 PATH，默认只提示向适用的 Shell 配置添加以下内容。

```bash
export PATH="$HOME/.local/bin:$PATH"
```

可选的 `--setup-path` 使用可识别区块，重复执行不得重复写入。CLI 入口在首次成功安装时注册。

### 7.2 构建与激活事务

1. 获取独占锁，核查未完成事务，记录原 current、previous、渠道、固定状态和入口归属。
2. 解析目标提交。命中健康安装时复用；否则创建独立版本目录并写入 building 清单。
3. 获取并检出官方源码，核对提交、产品版本及工具链。安装依赖并执行第 2 节的过滤构建。
4. 在隔离数据目录中运行健康检查。失败时标为 failed、保留日志，不改变当前入口。
5. 写入 ready 清单和待切换记录。用同目录临时软链接及 rename 原子替换 current，随后更新 previous。
6. 首次安装时注册启动器，从源码目录之外验证实际命令入口。失败则恢复原链接、入口和状态；首次安装失败时移除本次新建的入口。
7. 原子写入状态文件，清除事务标记、追加历史、释放锁。清理失败需独立报告，不破坏已生效的安装。

单次 rename 只保证一个目录项的切换。current、previous 和状态文件之间由事务记录协调。异常退出后，下一次写操作先核对实际链接和清单，再决定完成提交或恢复旧值。无法确定时停止写入并交由 doctor 报告。

### 7.3 健康检查

依次检查入口文件、固定 Node.js、必要运行资源，再用该 Node.js 调用入口的 `--help`、`--version` 和 `doctor --json`。使用临时 ZCODE_DATA_BASE_DIR，避免验证过程写入真实用户数据。Phase 0 确认隔离是否完整、版本参数是否存在、诊断字段与退出码含义。

入口缺失、解释器不可用、原生模块加载失败和必要资源缺失均阻止激活。未登录、未配置模型或缺少可选工具只提示。遇到无法分类的错误，保留脱敏诊断并暂停激活。交互式 TUI 还需在真实终端验收。

### 7.4 回滚与异常处理

回滚不访问网络。验证 previous 的清单、运行时和入口，按同一事务机制交换两个链接并固定版本。再次回滚可以切回。通过 `update --channel stable` 或 `update --channel main` 恢复跟踪。程序回滚无法逆转 ZCode 已执行的数据迁移。

| 故障 | 恢复策略 |
|---|---|
| API 限流、断网、源码下载失败 | 有限重试，提示原因，保留当前安装 |
| 工具链不符、锁文件不一致、磁盘不足 | 中止并显示具体缺口，不自动调整系统环境 |
| 构建失败、验证失败 | 标记失败并保存脱敏日志，不切换 |
| Ctrl+C、超时 | 停止构建子进程，记录中断并释放本次锁 |
| 进程被强制终止 | 下次写操作按事务记录和进程状态恢复 |
| 切换后入口失败 | 恢复旧链接及渠道，报告验证错误 |
| 旧 CLI 仍在运行 | 保留其真实版本目录，无法确认闲置时跳过清理 |

## 8. 启动器参考实现

下列代码说明启动器的最小职责，尚未安装。解析版本路径时只在子 Shell 内切换目录。Node.js 进程继承调用者的工作目录、终端、参数、信号及退出状态。

```bash
#!/bin/bash
set -eu

root="${XDG_DATA_HOME:-$HOME/.local/share}/zcode-manager"
if [ ! -d "$root/current" ]; then
    echo "ZCode CLI 未安装，请运行 zcode-manager install" >&2
    exit 1
fi

version_dir="$(CDPATH= cd -P "$root/current" && pwd -P)"
node="$version_dir/runtime/node"
entry="$version_dir/source/apps/zcode-cli/packages/cli/dist/zcode.cjs"

if [ ! -x "$node" ] || [ ! -f "$entry" ]; then
    echo "ZCode 运行时或入口缺失，请运行 zcode-manager doctor" >&2
    exit 1
fi

exec "$node" "$entry" "$@"
```

普通启动不调用 Git、pnpm 或管理器，不检查更新。解析一次实际版本路径可避免切换期间混用两个版本的解释器和入口。管理器不能在旧进程仍需加载资源时删除该目录。

## 9. 配置、清单与状态

### 9.1 默认配置

配置优先级从高到低为命令行参数、管理器环境变量、config.json、内置默认值。首次安装的默认渠道由配置决定。后续普通更新遵循已保存的渠道和固定状态。示例环境变量为 `ZCODE_MANAGER_CHANNEL=main`。

```json
{
  "schemaVersion": 1,
  "channel": "stable",
  "retention": {
    "keepVersions": 2,
    "autoClean": false,
    "logRetentionDays": 14
  },
  "runtime": {
    "nodePath": null,
    "pnpmPath": null,
    "strictVersions": true
  },
  "build": {
    "frozenLockfile": true,
    "disableHusky": true,
    "timeoutSeconds": 1800
  },
  "network": {
    "timeoutSeconds": 30,
    "retries": 3
  },
  "logging": {
    "level": "info",
    "saveBuildLogs": true
  }
}
```

### 9.2 版本清单示例

```json
{
  "schemaVersion": 1,
  "id": "4.0.0-6d86cdaa161f",
  "productVersion": "4.0.0",
  "channel": "stable",
  "source": {
    "repository": "zai-org/ZCode",
    "tag": "v4.0.0",
    "commit": "6d86cdaa161f70573e88ce1ad2d15ea767167285"
  },
  "runtime": {
    "nodeVersion": "24.14.0",
    "pnpmVersion": "10.33.2",
    "platform": "darwin",
    "arch": "arm64"
  },
  "build": {
    "type": "cli-only",
    "entry": "source/apps/zcode-cli/packages/cli/dist/zcode.cjs",
    "status": "ready"
  },
  "installedAt": "2026-12-15T10:00:00+08:00",
  "managerVersion": "0.1.0"
}
```

实际清单从构建环境采集，main 安装的 tag 可为 null。状态按 building → ready 或 building → failed 转换。

### 9.3 全局状态示例

```json
{
  "schemaVersion": 1,
  "activeChannel": "stable",
  "current": "4.0.0-6d86cdaa161f",
  "previous": null,
  "pinned": false,
  "lastSuccessfulUpdateAt": null,
  "transaction": null
}
```

实际运行版本以有效的 current 链接和对应清单为准。状态文件损坏时可重建可推导的字段，无法恢复的渠道信息应提示确认。history.jsonl 逐行记录时间、动作、原版本、目标版本、结果和错误类别，便于排查安装、更新、回滚和删除操作。

## 10. 诊断、安全与存储

- **诊断**。doctor 检查系统架构、Git、Node.js、pnpm、PATH、命令冲突、目录权限、链接、清单、原生资源、CLI 启动、残留锁和失败构建。分别报告错误、警告及修复命令。运行能力与重新构建能力分开报告。
- **并发**。install、update、use、rollback、remove、clean、uninstall 和 doctor --fix 共用独占锁，记录 PID、开始时间和操作。发现其他活动进程时退出，不能只按锁的年龄删除。只读命令可以报告进行中的事务。
- **路径**。校验版本参数，拒绝路径穿越。删除前核对真实父目录、清单和入口所有权。链接只移除链接本身，不递归进入外部目标。未知文件保留并报告。
- **构建信任**。使用参数数组启动子进程，避免动态拼接 Shell。固定提交并冻结依赖锁文件。依赖安装会执行上游脚本，仍需信任源码和依赖。只向子进程传递必要环境，日志不得包含凭证或完整环境变量。
- **空间**。默认清理目标为保留当前和上一版本，自动清理关闭。手动 clean 优先清理失败构建和过期缓存，保护在用版本。pnpm 的共享存储不归管理器所有，不执行全局 store prune。目录大小不等于实际可释放空间，尤其是存在硬链接和写时复制时。

## 11. 卸载与手动恢复

| 内容 | uninstall | uninstall --self |
|---|---|---|
| 受管 zcode 入口、版本目录、current、previous | 移除 | 移除 |
| 管理器自有下载缓存 | 移除 | 移除 |
| 管理器代码、管理入口、配置、必要日志与历史 | 保留，清空活动版本引用 | 移除 |
| 用户数据、系统工具链、共享 pnpm 存储和外部同名文件 | 保留 | 保留 |

先支持预览 `zcode-manager uninstall --self --dry-run`。若有活动版本无法安全删除，列出阻塞项并保留恢复入口。管理器添加过 PATH 区块时，只有区块未被修改且移除不会影响其他工具才考虑清理。

仓库提供独立 Bash 卸载脚本，供 Node.js 缺失或管理器损坏时恢复。手动排障时按第 4 节逐项核对实际 XDG 路径和文件归属，先检查命令入口和版本链接，再处理受管目录。遇到未知归属文件时保留并报告。

## 12. 实施计划

### Phase 0 · 环境调查与基线构建

- [ ] 检查 macOS、CPU、Git、Node.js、pnpm、版本管理器、PATH 和同名命令。
- [ ] 在隔离目录获取一个正式提交，按第 2 节完成安装与构建，记录 prepare 行为。
- [ ] 验证入口旁资源、原生模块、工作目录、诊断字段、版本输出和 TUI 交互。
- [ ] 记录耗时、磁盘占用和网络下载范围，验证数据隔离及 HUSKY 设置。
- [ ] 以可重复的基线为准，评估过滤安装是否可行，记录两种架构的实测范围。

### Phase 1 · v0.1.0 日常安装与更新

- [ ] 引导安装、命令冲突检查、配置和版本解析。
- [ ] 实现 install、status、check、update、uninstall 和独立启动器。
- [ ] 实现基本操作锁、隔离构建、健康检查、原子切换、失败恢复和日志。
- [ ] 将 dry-run 与归属检查纳入修改类命令，完成基本安装和失败场景测试。

### Phase 2 · v0.2.0 多版本管理

- [ ] 实现 list、use、rollback、remove、clean。
- [ ] 支持版本固定、重复构建、离线回滚、旧进程保护和中断恢复。
- [ ] 使用隔离目录和模拟 Git 远端测试多提交、同版本、断网和清理行为。

### Phase 3 · v0.3.0 诊断与可恢复性

- [ ] 实现 doctor、doctor --fix、uninstall --self 和独立卸载脚本。
- [ ] 统一 JSON 输出、错误报告和日志脱敏，补齐自动化测试与故障处理文档。
- [ ] 在可用的 macOS 架构上完成真实交互测试，标注未验证平台。

### 后续可选增强

独立受管 Node.js 与 pnpm、过滤安装、产物精简、管理器自更新、Shell 补全、Linux 支持。若官方发布 CLI 成品，增加校验和下载模块，沿用现有激活、回滚和卸载接口。

## 13. 验收清单

测试应在隔离的 HOME 和 XDG 目录中运行，使用模拟远端和模拟构建命令注入故障。真实上游构建与 TUI 验收单独记录。以下均为待验证项。

| 编号 | 场景 | 通过条件 |
|---|---|---|
| T01 | 全新安装 | 启动器可用，清单与提交一致 |
| T02 | 重复安装 | 相同健康提交无需重新构建 |
| T03 | 任意目录启动 | 保留调用者工作目录 |
| T04 | 中文、空格、空参数 | 参数逐项原样传递 |
| T05 | TUI 启动和退出 | 终端恢复，信号与退出状态正确 |
| T06 | 无可用更新 | 不下载源码或重建 |
| T07 | 正常升级 | 新版本生效，原版本成为 previous |
| T08 | 下载中断 | 旧版保持可用 |
| T09 | 安装依赖、构建或验证失败 | 旧版可用，日志可追溯 |
| T10 | Ctrl+C 或强制终止 | 无半成品激活，锁和事务可恢复 |
| T11 | 更新时已有 CLI 运行 | 原进程可继续加载旧版资源 |
| T12 | 离线回滚 | 无网络、无重建，可再次切回 |
| T13 | 固定 Node.js 路径失效 | 诊断明确指出缺失运行时 |
| T14 | 同名外部文件 | 安装和卸载均不覆盖、不删除 |
| T15 | 并行更新 | 仅一个写操作持锁 |
| T16 | 删除当前版本 | remove 拒绝执行 |
| T17 | 普通卸载 | CLI 移除，管理器可用于重新安装 |
| T18 | 完整卸载 | 清理全部受管文件，保留未知文件 |
| T19 | 卸载前后比较用户目录 | ~/.zcode 内容未被管理器修改 |
| T20 | 其他 Node.js 项目 | 系统工具链和共享缓存未受清理影响 |
| T21 | 相同产品版本、不同提交 | 安装可区分，模糊选择返回候选项 |
| T22 | dry-run | 安装目录、配置、日志、缓存均无变化 |
| T23 | 日常启动 | 管理器不联网、不检查更新 |
| T24 | 强制重建同一提交失败 | 当前目录和原版本保持完整 |
| T25 | 激活后验证失败 | 链接、渠道及状态恢复到切换前 |
| T26 | 目录内存在外部软链接 | 清理和卸载不影响链接目标 |
