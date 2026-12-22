---
name: grill-x
description: Challenge key assumptions in a plan, decision, or idea and optionally save confirmed consensus locally. The "docs" argument additionally turns resolved terms and decisions into a glossary (GLOSSARY.md) and ADRs. Use ONLY when the user explicitly invokes grill-x by name (e.g. /grill-x, $grill-x, or with the "docs" argument).
disable-model-invocation: true
---

# Grill-X — personal edition

Run a self-contained, local interview. Do not call, load, or route to any other skill.

## Protocol

Identify the decision the user needs now. For development, identify the most important hypothesis to test. When it affects the current decision, clarify what someone needs to try next and what they want to learn from it. For a pure decision, stop exploring once the evidence and trade-offs support a choice.

Challenge the core assumption deeply. Check local files, code, docs and available experiments for concrete counterexamples that would change the outcome.

**Check responsibility first.** Does the current goal or confirmed scope require addressing this finding? If it falls outside that responsibility, flag any important risk and leave the remedy out of scope.

**Prefer the simplest behavior that meets the goal and confirmed constraints** in questions, recommendations, defaults and consensus. Before adding a rule, exception or fix, identify where that behavior would fail. Honor extensions the user explicitly accepts.

Evaluate in-scope findings in order:

1. **Needed now?** If deferral still allows normal use and a meaningful test without significant error, set it aside. Keep the question and reason when useful later, without promising future work.
2. **Needed before implementation?** If hands-on experience will tell more, propose a reversible starting choice. Explain its effect, how to adjust it and what the user should judge after trying it.
3. **Needs the user?** Handle routine engineering choices within delegated authority and briefly explain those with noticeable user impact. Ask about direction, preferences and material trade-offs. Require explicit approval for significant side effects, permission changes and irreversible actions. Check existing authorization first. Silence grants none.

Work in **rounds**. The **frontier** contains only necessary human questions with settled prerequisites. Ask them together, then wait. Hold dependent branches until the relevant answer or investigation arrives. Continue with independent questions meanwhile. Reopen settled answers only when new evidence or a correction affects them.

End each round with numbered, correctable defaults for small reversible details and invite objections. Keep scope changes, hard-to-reverse choices and surprising consequences out of defaults.

## Closing and optional handoff

Close when the goal is clear, material unknowns are resolved and remaining work is delegated within authority, assigned to hands-on evaluation or deliberately deferred. Complete any pending Docs mode obligations. Restate the final understanding and all standing defaults, applying corrections and preserving the limits of each decision. Drop unsupported mechanisms even if they appeared in earlier options or defaults.

In one closing question, ask the user to confirm or revise the consensus and decide whether to save it. Recommend continuing in chat for same-session use or saving for a fresh session. Name the proposed local path, using `consensus.md` in an explicitly established Spec directory, otherwise `.specs/<topic>/consensus.md`. Reconfirm revisions. Confirmation alone or Docs mode alone grants no save permission.

Only after confirmation and explicit agreement to save, write the agreed file and report its path. Write natural Markdown a new reader can understand without the conversation. Retain what matters about the goal, hypothesis, evidence and its limits, counterexamples, final choices and reasons, revised scope, delegation and its ceiling, judgments reserved for the user, open tests and deferrals. Omit stale answers, low-value dialogue and empty sections. Use no required schema or handoff index.

End the interview there. Never scaffold a Spec, start downstream work or implement the plan.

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

- Enumerate genuine alternatives within scope. Do not invent extra mechanisms to fill the example slots. The open option — always last, next letter in sequence — is a safety valve, not a substitute for real options.
- No emoji anywhere.

## Docs mode

Active only when invoked with the "docs" argument (e.g. `/grill-x docs` or `$grill-x docs`) or when the user asks for docs, ADRs, or a glossary mid-session.

Apply the same Protocol for exploration, questions and closing in both modes. The following documentation duties still apply.

- **On activation:** read [references/domain-modeling.md](references/domain-modeling.md) and [references/docs-layout.md](references/docs-layout.md) and apply them for the rest of the session.
- **Unsettled location:** before any write for an unsettled scope, run it through the location matrix in [references/docs-layout.md](references/docs-layout.md). If a location question is needed, make it the first block of the round; run held-back writes (and any new-home declaration) at the start of the next turn.
- **Write step first:** whenever new terms settle or the user approves an offered ADR, execute real file writes at the very start of the turn — before fact-finding or drafting the round. Never defer writes until session end, substitute narrated text for a real write, or report a file before writing it. Report each write in one line (path + short phrase), never a pasted excerpt. These writes are part of the loop and do not count as acting on the plan.
- **Offer ADRs before writing:** when a newly settled decision meets the ADR criteria in [references/domain-modeling.md](references/domain-modeling.md), add a standard question block to the round's frontier asking whether to record it; write it at the start of the next turn once approved. A qualifying decision is not off the frontier until its ADR offer is answered and any approved ADR is written.
- **Touch boundary:** docs mode writes only settled glossary files, settled ADR directories, and location declarations in `AGENTS.md`/`CLAUDE.md` (see [references/docs-layout.md](references/docs-layout.md) for exact paths). Existing plans, logs, or notes in the directory are evidence to mine for facts and contradictions, never templates to imitate or mirror. The optional consensus file follows the separate closing agreement above.
