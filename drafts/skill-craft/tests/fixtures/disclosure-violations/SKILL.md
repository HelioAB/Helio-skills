---
name: disclosure-violations
description: Tests nested references, orphan references, unreferenced scripts or assets, and long reference TOC checks.
---

# Disclosure Violations

Direct references:
- [A](references/a.md)
- [B](references/b.md)
- [Long without TOC](references/long-no-toc.md)
- [Long with TOC](references/long-with-toc.md)

Direct resources:
- Run `node scripts/main.mjs`
- Template: `assets/used.txt`
