# Skills Wizard 验收记录

2026-12-12 在 macOS、Node.js 26.12.0、npm 11.20.0 下验证。终端走查使用 Python 标准库分配的真实 PTY，窗口 145 × 40，TERM 为 xterm-256color，向无参数 CLI 发送方向键、空格、回车和 Ctrl+C。源 Git 仓库、项目和 HOME 均在临时目录。中文选项、复选框、Link 回写警告、Copy 隔离提示和是非确认均正常输出。

| 操作 | 退出码 | 观察结果 |
| --- | --- | --- |
| 在第一屏 Ctrl+C | 130 | 显示已取消，未建宿主目录 |
| 默认项目、双宿主、工程开发、Link | 0 | 两处各建 5 个链接，Git 检查 research 已忽略 |
| 查看状态 | 0 | 两个宿主均列出 research link，与快捷 status 一致 |
| 重跑，跳过分类，取消 grill-x 并增选 flashcard-extract | 0 | 两处移除原链接并建立新链接 |
| 显式全局、元技能、Copy | 0 | 模拟 HOME 双宿主均有副本，未提示 Git 忽略 |
| 只选自定义目录 custom、元技能、Copy | 0 | 项目 .gitignore 包含 /custom/skill-craft，Git 确认命中 |
| 提交源变更，刷新 custom，快捷 update 刷新全局 | 0 | 快捷 status 从 outdated 变为 up-to-date，自定义副本内容为 v2，全局单独更新 |
| 自定义副本卸载先拒绝再确认 | 0、0 | 拒绝保留副本，确认后副本和 .gitignore 托管区块均移除 |
| 仅选 .agents 卸载 flashcard-extract | 0 | .claude 链接仍在 |
| 拒绝覆盖同名非托管目录 | 1 | 原文件保留，输出保留路径 |

在临时 npm 前缀执行 npm link，从其他目录对比全局命令与 node 直接运行入口的 status，输出一致。真实清单 validate 返回 7。npm test 的 13 项离线测试通过，包括 Git worktree、两种忽略文件、字节保持、安全卸载、模式切换和按提交子树更新。未在 Windows、Linux 或 Node 18 上实机运行。

## 2026-12-13 项目级向导（08–12）

macOS 27.2.1 arm64，Node.js 26.12.0，npm 11.20.0，Python 3.15。执行 `npm test`，21 项通过，0 失败、0 跳过，退出 0。`node cli/index.mjs validate` 校验 7 个 skill，退出 0。

执行 `python3 tests/skills-wizard/acceptance.py`，退出 0。脚本在临时源 Git 仓库、目标 Git 项目和独立 HOME 中使用 145 × 40 的真实 PTY，TERM 为 xterm-256color，禁用颜色。逐次检查终端属性恢复，结束时 HOME 为空。下表为 CLI 进程退出码，向导内的拒绝和冲突在回到主菜单后正常退出。

| 操作 | 退出码 | 实测结果 |
| --- | --- | --- |
| 空项目进入通用效率，先撤销再保存，增选工程开发 | 0 | 撤销后光标在通用效率，中文行前缀对齐。通用效率 3/3、学习沉淀 2/3、工程开发 5/5、全部 5/7。从方式页返回保留完成选择光标和 5 项勾选 |
| 默认双宿主安装、查看状态、快捷 status 和 uninstall | 0 | 每处 5 个链接，research 命中本地忽略规则，快捷卸载后 exclude 恢复原字节 |
| 一处 research 已链接、另一处缺失，grill-x 方式混合 | 0 | 默认只补缺失副本，保留已有链接和本地编辑。无新增时主动统一转换 2 项，得到 4 个最新副本。重跑无变更 |
| 取消全部，分别 Esc、默认否、接受 | 0 | 每次只出现一个确认，显示 4 个副本的本地修改风险。返回和拒绝保留文件和规则，接受后两处清空，源内容完整，exclude 恢复原字节 |
| 自定义 custom、共享 .gitignore、源提交后刷新 | 0 | 快捷 status 报 outdated，向导提示 1 个副本并更新到 v2，随后操作默认宿主未影响 custom |
| 自定义 ../home、同名非托管目录 | 0 | 扫描前提示越界，冲突显示完整路径，原目录保留 |
| 分类内 Ctrl+C | 130 | 终端属性恢复，未写入 |

离线测试还覆盖两种旧参数、已有目录链接越界、待建子目录的 Git 忽略规则、普通仓库及 linked worktree、版本未知跳过、四类冲突、确认期间状态变化和替换失败回滚。快捷命令遇到越界或旧参数退出 1。

本轮未在 Windows（含 junction）、Linux、Node.js 18 或不同终端字体和窗口宽度下实测。未重复执行全局 npm link，历史验证见上一节。
