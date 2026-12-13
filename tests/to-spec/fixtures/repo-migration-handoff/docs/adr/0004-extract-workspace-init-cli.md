# ADR-0004: Extract Workspace Initialization to Standalone CLI

Workspace initialization (Git repo setup, Agent skeleton files, Codex project config, and interactive wizard) is extracted from the personal skills repository into an independent CLI project (`standalone-workspace-init`).

The source repository retains only personal document lifecycle skills and expects target projects to already have a Git repository. Ownership of initialization core logic, tests, and domain docs moves to the standalone CLI project.
