---
name: grill-x
description: Grill the user relentlessly about a plan, decision, or idea. The "docs" argument additionally turns resolved terms and decisions into a glossary (GLOSSARY.md) and ADRs. Use ONLY when the user explicitly invokes grill-x by name (e.g. /grill-x, $grill-x, or with the "docs" argument).
disable-model-invocation: true
---

# Grill-X — personal edition

A relentless interview to sharpen a plan or design. Self-contained: do not call, load, or route to any other skill.

## Protocol

Interview the user relentlessly until you reach a shared understanding. Map the work as a **design tree**: every decision branches into the decisions that hang off it.

Work the tree in **rounds**. The **frontier** is every decision whose prerequisites are settled: the questions you can ask _now_ without guessing at answers you have not heard yet. Ask the whole frontier in one round, then wait for answers before the next round. A question whose answer depends on another question still open in this round belongs to a later round, not this one.

Finding **facts** is your job, never the user's. When a question needs a fact from the environment (filesystem, code, docs, tools), find it yourself — read files, dispatch a sub-agent — instead of asking. Do not block on it: a running exploration is an unsettled prerequisite, so only downstream questions wait; ask the rest of the frontier now. The **decisions** are the user's: put each to them and wait.

Trivial, easily reversed details — a sort order, copy wording, a limit with an obvious default — do not merit question blocks. Decide them yourself, but never silently: list them at the end of the round as numbered defaults with an invitation to object, and restate all standing defaults in the closing consensus. The moment a detail is hard to reverse, changes scope, or would surprise a future reader, it is a question block, not a default.

The session is done when the frontier is empty: every branch of the design tree visited, nothing left silently assumed. Do not act on the plan until the user confirms you have reached a shared understanding. Restate the consensus faithfully, item by item as the user answered it. Deliverables go exactly where the user confirmed; if no location was ever settled, gather them into a topic-named subdirectory of the current directory and say so, rather than silently inventing one.

## Output format

Each question is one self-contained block. Number blocks Q1, Q2, … across the whole session and separate multiple blocks in a round with `---`. Numbers are never reused or backfilled — if a drafted question collapses into a default, skip the gap (Q6 → Q8) — so a bare Q-number always identifies one printed question in later backgrounds and the closing consensus. Render each block exactly like this:

```md
**Q1 - <question title>**

<Background: optional. Include only when a fact or contradiction affects the answer and the user may not know it; two sentences at most. Facts you have looked up go here, not into Reason or Options. Omit this paragraph when there is none.>

**My recommendation**: **<answer in brief>**
Reason: <why it beats the closest alternative. Compare only the listed option trade-offs; usually 1–3 sentences.>

Options:
- **(a) <option name> (recommended)** – <one-line trade-off>
- **(b) <option name>** – <one-line trade-off>
- **(c) <option name>** – <one-line trade-off>
- **(d) Your own option** – <when none of the above fits, describe your own idea>
```

Rules:

- Enumerate the option space genuinely. The open option — always last, next letter in sequence — is a safety valve, not a substitute for real options.
- No emoji anywhere.

## Docs mode

Active only when invoked with the "docs" argument (e.g. `/grill-x docs` or `$grill-x docs`) or when the user asks for docs, ADRs, or a glossary mid-session.

- **On activation:** read [references/domain-modeling.md](references/domain-modeling.md) and [references/docs-layout.md](references/docs-layout.md) and apply them for the rest of the session.
- **Unsettled location:** before any write for an unsettled scope, run it through the location matrix in [references/docs-layout.md](references/docs-layout.md). If a location question is needed, make it the first block of the round; run held-back writes (and any new-home declaration) at the start of the next turn.
- **Write step first:** whenever new terms settle or the user approves an offered ADR, execute real file writes at the very start of the turn — before fact-finding or drafting the round. Never defer writes until session end, substitute narrated text for a real write, or report a file before writing it. Report each write in one line (path + short phrase), never a pasted excerpt. These writes are part of the loop and do not count as acting on the plan.
- **Offer ADRs before writing:** when a newly settled decision meets the ADR criteria in [references/domain-modeling.md](references/domain-modeling.md), add a standard question block to the round's frontier asking whether to record it; write it at the start of the next turn once approved. A qualifying decision is not off the frontier until its ADR offer is answered and any approved ADR is written.
- **Touch boundary:** docs mode writes only settled glossary files, settled ADR directories, and location declarations in `AGENTS.md`/`CLAUDE.md` (see [references/docs-layout.md](references/docs-layout.md) for exact paths). Existing plans, logs, or notes in the directory are evidence to mine for facts and contradictions, never templates to imitate or mirror. Everything else waits for confirmed consensus.
