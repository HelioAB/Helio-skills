# Create

## Choose the handoff

- With clear requirements, a spec or a proven conversation workflow, go directly to a proposal.
- If only engineering choices are missing, include recommended defaults for path, invocation boundaries or script use in the proposal for one confirmation.
- If business ambiguity prevents design, pause and ask 1–3 design-changing questions. Once the user's context resolves the ambiguity, proceed as above. If explicitly asked to skip clarification, state assumptions in a minimal proposal. Approval still applies.

## Propose before writing

Derive the smallest workable method from the goal, exclusions, inputs, user's distinctive practices, decision rights, criteria to proceed or stop and verifiable output. Leave open choices flexible. Add domain knowledge, examples or precise formats only where needed. These considerations need no fixed sections.

Show the explicit destination (suggest one without assuming private repository conventions), file layout with reasons, frontmatter draft and workflow with key safeguards. Start with SKILL.md alone. Explain loading conditions for any references, the purpose of assets and how to invoke any necessary scripts.

Use YAML frontmatter between `---` delimiters. Match `name` to the directory (1–64 lowercase letters, digits or hyphens, no edge or consecutive hyphens). Give a nonempty `description` of function and invocation conditions within 1,024 characters. Optional fields include `license`, `compatibility` (string up to 500 characters), `metadata` (string keys and values) and `allowed-tools` (space-delimited string).

Wait for explicit confirmation of both structure and path before creating directories or writing files.

## Deliver

Write complete approved files directly without scaffolding, placeholders or auxiliary README/CHANGELOG documents. Apply shared verification to the new directory. Report actual files written, body lines, estimated tokens, severity counts, findings and any script test results.
