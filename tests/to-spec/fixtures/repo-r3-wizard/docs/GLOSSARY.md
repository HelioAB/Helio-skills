# Domain Glossary

## Language

**Layered Configuration Wizard**:
Interactive configuration flow with sibling top-level modules (`Git`, `Agent`, `Codex`) sharing a common navigation, draft, and validation model.

**Primary Worktree**:
The main repository checkout directory where initialization starts, distinct from additional linked worktrees created for feature branches.

**Branch Role**:
A configured logical branch reference (main branch role or development branch role) used as an explicit starting point for branch or worktree operations.

**Forward Dependency Prompt**:
When enabling a feature whose upstream dependency is disabled, prompt the user to enable the dependency explicitly.

**Reverse Dependency Pause**:
When disabling an upstream option, dependent downstream options pause (do not take effect) without silently deleting their configured values.
