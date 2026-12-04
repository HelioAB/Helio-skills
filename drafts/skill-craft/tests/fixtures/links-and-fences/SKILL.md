---
name: links-and-fences
description: Tests broken relative links, Windows backslash paths, external links, and fenced code block isolation.
---

# Links and Fences

Valid links that must pass:
- Reference: [ok](references/ok.md)
- Script: `node scripts/tool.mjs --help`
- External: [spec](https://agentskills.io/specification), [http](http://example.com), [mail](mailto:dev@example.com), [anchor](#section)
- Windows env path example (not relative): `%USERPROFILE%\.claude\projects\demo.jsonl`

## Section

Fenced code blocks must be ignored:

```markdown
[fake-broken](references/not-real.md)
`scripts\not-real.py`
`./also-missing.md`
```

~~~text
[tilde-broken](references/tilde-missing.md)
references\tilde-win.md
~~~

Real violations below:
- Broken markdown link: [missing](references/missing.md)
- Broken backtick path: `scripts/missing.mjs`
- Backslash backtick path: `scripts\tool.mjs`
- Backslash markdown link: [win](references\ok.md)
