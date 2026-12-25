---
name: handoff
description: Use only when the user explicitly invokes /handoff or $handoff by name. Save the visible discussion as local Markdown so a new session can pick it up. Mentions of handoffs and changes in context usage never trigger this skill. The 30% mark is a personal habit, not a trigger.
disable-model-invocation: true
---

# Hand off an open-ended discussion

Give the next session enough context to understand the discussion from the entry file alone and explore individual questions as needed. A handoff can happen before anyone has settled on a goal, an approach, or a shared view. Saving it implies neither agreement nor permission to act.

## Establish the destination and scope

If the user supplied no path, ask which local directory or Markdown file to use. Wait for their answer before writing. Never choose a project or temporary directory yourself. Skip questions about the next session’s goal or whether everyone agrees.

Cover the entire visible conversation by default, including valuable topics unrelated to the final question or to each other. If the user narrows the scope in plain language, stay within it and keep side discussions that have independent value within that scope. If context compaction or another limitation has hidden earlier turns, identify known gaps and avoid claiming to have recovered the full conversation.

Use only information already available in the discussion. Do not read historical logs, investigate further, or verify claims externally. Leave log analysis to session-log, clarification of unknowns, challenges to assumptions, and confirmation of consensus to grill-x, and formal specifications to to-spec. Do not interview the user, invoke other skills, edit project glossaries or ADRs, produce formal specifications, tickets, or execution plans, or start downstream work.

## Reconstruct the discussion by question

- Group related ideas, merge repeated explanations, use consistent terminology, and make existing connections explicit. Rewrite freely without adding substantive conclusions. Combine principles, examples, corrections, distinctions between concepts, and special restrictions scattered across turns into a coherent explanation. Preserve each distinct insight along with its assumptions, limits, exceptions, and key details.
- Explain in ordinary language who said what and how certain they were. Distinguish user requirements and preferences, agent suggestions, inferences, and provisional agreement. Never turn a suggestion into a decision. Preserve where each user preference, correction, or constraint applies. Quote key wording when paraphrasing would lose meaning.
- For routine mistakes, keep only the correction. When a misconception is instructive, explain why it arose and how to understand the issue correctly. For unresolved disagreements, present each position, its supporting evidence, and what remains unknown. Leave the disagreement open.
- Include relevant findings, key data, essential excerpts, and analysis from external materials already discussed. Cite available sources for verification so readers can recover the existing understanding without rereading the originals. Give time-sensitive facts a date or time frame and remind readers to recheck them before acting.
- Remove pleasantries, mechanical repetition, and uninformative tool output. Redact sensitive information throughout, including in quotations, examples, and source references.

## Organize the entry file and supporting notes

For either path type, write only the entry file when the material fits comfortably there. Split and name notes according to how independently the topics can be understood and how readers will find them. Use no fixed file count, compression ratio, length, or token threshold. Categories, templates, and separate design, evidence, or decision documents are optional.

| User supplies | Entry file | Where supporting notes go, if needed |
| --- | --- | --- |
| Directory `./handoff/` | `./handoff/README.md` | Directly in `./handoff/` |
| File `./handoff/context.md` | `./handoff/context.md` | In `./handoff/context/`, named after the file without its extension |

Make the entry file self-contained. Explain when the handoff took place, what prompted the exploration, what emerged, and how the topics relate. Include current judgments, preferences, constraints, open questions, contradictions, and known gaps as relevant. Let the discussion determine the headings.

Link from the entry file to every supporting note. Beside each link, summarize the important information and explain when to read further. For example, describe what is known about log retention and its limits, then point readers assessing whether they can recover past sessions to the relevant note. Use Markdown links relative to the file containing each link so the whole set can move together.

## Write safely and review against the conversation

Treat each handoff as independent. Do not incrementally maintain earlier handoffs. Before writing, check the user’s destination and every planned path, including the entry file, supporting notes, and required directories. If the destination is ambiguous, paths conflict, or a write would overwrite existing material without authorization, stop and ask the user to clarify or resolve the conflict. Never switch locations on your own. If interrupted, report what was written, what was partially written, and what remains unfinished. Do not report a partial handoff as complete.

After writing, return to the original visible discussion and compare each in-scope question with the saved files once. Rereading the files alone can miss entire topics.

- Can you locate every distinct insight, unrelated topic, and relevant side discussion? Are the assumptions, limits, exceptions, and key details intact?
- Are meaning, attribution, and certainty accurate? Are unresolved questions still open? Have you preserved evidence, sources, time frames, and known gaps, and redacted sensitive information?
- Does the entry file convey the whole picture on its own? Does it link to every note with a summary and a reason to read it? Do the actual paths match the requested destination, and does every internal link resolve to the intended file?

Correct omissions and distortions in this handoff directly, without requiring user review. Check paths and conflicts again before adding any files.

Briefly report the actual entry path, scope, and known gaps. Include a sentence the user can paste into a new session, substituting the actual entry path in this example.

> Please read `./handoff/README.md` first for an overview of our earlier discussion, then follow the links to supporting notes as needed for the current question.
