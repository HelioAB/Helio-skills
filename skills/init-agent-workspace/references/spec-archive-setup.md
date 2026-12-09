# Spec 归档与双层主干门禁初始化（原因与做法）

适用前提：目标目录为 Git 仓库，已安装 Node.js `18+` 与 `git`（零外部依赖）；若需自动配置 GitHub 仓库的 Squash Merge 策略，还需安装并登录 `gh` CLI。

---

## 一、为什么这样配置（Design Rationale）

- **开发期零跨分支摩擦**：切出 `feat/*` / `fix/*` 后，将需求 Spec、research、prototype 及多轮 QA 迭代产物直接放入开发分支的 `.specs/` 目录随代码演进，无需维护常驻 `.worktree/_specs/` 或本地目录软链/junction。
- **合入前一键归档与清理**：在合并 `main` 前执行 `node scripts/archive-spec.mjs`，脚本通过系统临时目录创建临时 worktree 将 `.specs/` 归档到只读孤儿分支 `meta/specs` 并推送，完成后立即清理临时 worktree，仅在归档成功后才执行 `git rm -r .specs/` 并提交。
- **双层自动门禁兜底主干纯净**：
  1. **云端门禁**：GitHub Actions（`.github/workflows/specs-guard.yml`）在面向主干分支的 PR 中检查变更与 HEAD 树，若仍存在 `.specs/` 则失败并提示先运行归档脚本；同时将仓库合并策略限制为仅允许 Squash Merge（关闭 Merge Commit 与 Rebase Merge），保证 `main` 历史不残留中间过程产物。
  2. **本地门禁**：`.githooks/pre-commit`（通过 `git config core.hooksPath .githooks` 启用）阻断在 `main` 分支直接提交 `.specs/`，同时在 `feat/*` / `fix/*` 分支正常放行，且以托管块方式保留目标仓库既有的 `pre-commit` 校验逻辑。

---

## 二、怎么做（Agent 执行流程）

不要手工拼接 hook、workflow 或归档脚本，统一通过 `scripts/setup-spec-archive.mjs` 执行一次性初始化或幂等校准。

### 2.1 标准调用方式

```bash
# 1. 可选：先预览计划变更（不修改文件与 git 配置）
node scripts/setup-spec-archive.mjs --repo <目标仓库路径> --dry-run --json

# 2. 正式执行（推荐 Agent 始终加 --json 便于解析结果、告警与人工收尾项）
node scripts/setup-spec-archive.mjs --repo <目标仓库路径> --json

# 3. 离线环境执行（跳过远端推送与 GitHub API，输出人工收尾指引）
node scripts/setup-spec-archive.mjs --repo <目标仓库路径> --offline --json
```

常用参数：
- `--repo, --cwd <dir>`：目标 Git 仓库路径（默认当前工作目录）。
- `--remote <name>`：Git 远端名称（默认 `origin`）。
- `--main-branch <name>`：受保护主干分支名（默认自动探测 `origin/HEAD`、`main` 或 `master`）。
- `--specs-branch <name>`：只读归档孤儿分支名（默认 `meta/specs`）。
- `--workflow-file <name>`：`.github/workflows/` 下的门禁文件名（默认 `specs-guard.yml`）。
- `--offline, --skip-github`：离线模式，跳过 `meta/specs` 远端推送与 `gh` Squash Merge API 调用，输出清晰人工收尾步骤。
- `--no-agents`：不修改目标项目的 `AGENTS.md`（适用于人工精确维护 `AGENTS.md` 的仓库）。
- `--dry-run`：仅输出计划变更，不写入磁盘或修改 Git 配置。
- `--json`：输出结构化 JSON（包含 `changes`、`warnings`、`manualSteps`）。

### 2.2 幂等校准行为

重复运行 `scripts/setup-spec-archive.mjs` 安全且幂等：
- **`meta/specs` 孤儿分支**：若本地或远端已存在，则**原样保留所有历史目录与提交历史**，不重建也不覆盖；若均不存在，则无副作用地初始化含 `README.md` 的孤儿分支并在非离线模式下推送。
- **`scripts/archive-spec.mjs`**：从技能模板分发到目标项目的 `scripts/archive-spec.mjs`；模板升级后重跑可自动覆盖升级，确保单项目仓库自足。
- **`.github/workflows/specs-guard.yml`**：内容一致时保持 `unchanged`，规则更新时自动校准。
- **`.githooks/pre-commit` 与 `core.hooksPath`**：使用 `# >>> init-project:specs-pre-commit-guard >>>` 托管块原地更新，完整保留仓库原有 `pre-commit` 检查逻辑，重复运行不产生重复片段，并确保 `git config --local core.hooksPath .githooks` 已启用。
- **`.gitignore` 与 `AGENTS.md`**：若 `.gitignore` 中包含忽略 `.specs` / `.specs/` 的规则则自动移除，确保分支内 `.specs/` 可被 Git 追踪；若 `AGENTS.md` 存在且尚未记录 `scripts/archive-spec.mjs`，则在文末以托管块追加工作流说明（传入 `--no-agents` 可跳过）。

### 2.3 目标项目日常归档命令（`scripts/archive-spec.mjs`）

初始化完成后，在目标项目的开发分支（`feat/*` / `fix/*`）中使用：

```bash
# 默认：自动推导 YYYYMMDD-<branch-slug>，归档并推送 meta/specs，然后删除当前分支 .specs/ 并提交
node scripts/archive-spec.mjs

# 自定义归档目录名、附带 PR 号或标记为中途放弃（dropped）
node scripts/archive-spec.mjs --dir 20261209-feat-demo --pr 42
node scripts/archive-spec.mjs --dropped --local-only
```

---

## 三、退出码与人工收尾

| 退出码 | 含义 | Agent 应对动作 |
|---|---|---|
| `0` | 成功（含幂等无变更及 GitHub 配置优雅降级） | 解析 JSON，向用户汇报 `changes`、`warnings` 与 `manualSteps` |
| `1` | 目标目录非 Git 仓库或执行失败 | 根据 stderr 定位问题并反馈用户 |
| `2` | CLI 参数错误 | 修正参数后重跑 |

**人工收尾（离线、非 GitHub 远端或无 `gh` 权限时务必提醒用户）**：
1. 在 GitHub 仓库页面打开 `Settings -> General -> Pull Requests`，仅勾选 **Allow squash merging**，取消勾选 **Allow merge commits** 与 **Allow rebase merging**。
2. 若在离线模式下新建了 `meta/specs` 分支，恢复网络后执行 `git push origin meta/specs`。
3. 检查生成/更新的文件（`scripts/archive-spec.mjs`、`.github/workflows/specs-guard.yml`、`.githooks/pre-commit`、`.gitignore`、`AGENTS.md`）并按项目流程提交。
