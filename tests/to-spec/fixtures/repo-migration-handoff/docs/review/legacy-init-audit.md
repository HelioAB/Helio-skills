# Legacy Initialization Audit Findings

Read-only audit notes recorded before extracting the workspace initializer into a standalone CLI.

## 1. Git Identity Misjudgment

Audited locations: legacy `init-git` check helper (lines 42–68) and nested-repo integration test fixture.

- **Author-only identity**: The old check accepted `GIT_AUTHOR_NAME` and `GIT_AUTHOR_EMAIL` alone. With no valid committer identity available from configuration, environment, or fallback, the check passed but commit creation failed.
- **Borrowed parent repo local identity**: When initializing a nested repository inside an existing parent Git repo, `git config` lookups inherited the parent repository's local identity during testing. Once the initializer ran standalone outside that parent repo, identity resolution failed.

## 2. Rollback Feedback

Audited locations: legacy `orchestrator` project-step error path (lines 110–138) and `snapshot-restore` catch handler (lines 204–219).

- **Partial state after project step failure**: When a later project setup step failed, Codex configuration changes applied in an earlier step remained active on disk instead of being reverted.
- **Ignored restore exceptions**: Exceptions raised while restoring files from a backup snapshot were caught and ignored. As a result, the presence of a snapshot file does not prove that rollback/restoration succeeded.
