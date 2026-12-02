# Declaration Templates

Applies only when an ask-once settling creates a new home in a code repository (no prior declaration, no prior home). Write at the start of the next turn and report in one line. Never write for follow-events or non-project directories.

## Rules

- **Target file:** `AGENTS.md` preferred; `CLAUDE.md` only when `AGENTS.md` does not exist. If neither exists, ask in the location question block whether to create a minimal `AGENTS.md`.
- **Form:** if the target file already has a directory tree, merge into that tree and its comments (docs-related lines only); otherwise append the text template.
- **Language & scope:** match the target file's dominant language (English or Chinese); record only the settled location — no rationale, no advocacy.
- **Verbatim:** paste the matching template verbatim; do not recompose.
- **Upgrades:** replace an earlier template in place only when the user explicitly changes the settling; never rewrite a handwritten declaration — propose the edit and let the user apply it.

## English set

- Single context: `Persistent docs: glossary in docs/GLOSSARY.md, ADRs in docs/adr/.`
- Multi-context monolith: `Persistent docs: docs/GLOSSARY-MAP.md indexes the contexts, docs/adr/ for global/cross-context ADRs, and per-context docs/domains/<ctx>/GLOSSARY.md + docs/domains/<ctx>/adr/.`
- Monorepo: `Persistent docs: root docs/GLOSSARY-MAP.md + docs/adr/ for cross-package scope; per package <pkg>/docs/GLOSSARY.md, package-local ADRs in <pkg>/docs/adr/ when needed.`

Tree entries (merge into existing directory tree, docs-related lines only):

Single context:

```text
docs/            # GLOSSARY.md (glossary), adr/ (ADRs)
```

Multi-context monolith:

```text
docs/            # GLOSSARY-MAP.md (context index), adr/ (global ADRs), domains/<ctx>/GLOSSARY.md & domains/<ctx>/adr/ (per-context glossaries & local ADRs)
```

Monorepo:

```text
docs/                      # GLOSSARY-MAP.md (context index), adr/ (cross-package ADRs)
packages/<pkg>/docs/       # GLOSSARY.md (package glossary), adr/ (package-local ADRs, optional)
```

## 中文套

- 单上下文：`持久文档：docs/GLOSSARY.md（术语表）+ docs/adr/（ADR）。`
- 多上下文单体：`持久文档：docs/GLOSSARY-MAP.md（上下文索引）+ docs/adr/（全局 ADR）+ docs/domains/<ctx>/GLOSSARY.md 与 docs/domains/<ctx>/adr/（各上下文术语表与局部 ADR）。`
- Monorepo：`持久文档：根 docs/GLOSSARY-MAP.md + docs/adr/ 管跨包；各包 <pkg>/docs/GLOSSARY.md，包内 ADR 需要时用 <pkg>/docs/adr/。`

树注记（并入既有目录树，仅动 docs 相关行）：

单上下文：

```text
docs/            # GLOSSARY.md（术语表）、adr/（ADR）
```

多上下文单体：

```text
docs/            # GLOSSARY-MAP.md（上下文索引）、adr/（全局 ADR）、domains/<ctx>/GLOSSARY.md 与 domains/<ctx>/adr/（各上下文术语表与局部 ADR）
```

Monorepo：

```text
docs/                      # GLOSSARY-MAP.md（上下文索引）、adr/（跨包 ADR）
packages/<pkg>/docs/       # GLOSSARY.md（包术语表）、adr/（包内 ADR，按需）
```

## Custom or mixed locations

For any other path combination (including half-covered repos), use the single-slot form:
- English: `Persistent docs: {glossary path} + {ADR directory}.`
- 中文：`持久文档：{glossary 路径} + {ADR 目录}。`
