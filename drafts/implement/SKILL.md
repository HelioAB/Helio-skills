---
name: implement
description: Implement and verify one local Markdown ticket. Use only when explicitly invoked by name, e.g. /implement <ticket.md> or $implement <ticket.md>.
disable-model-invocation: true
---

# Implement one ticket

Start only with one unambiguous local Markdown ticket designated by the user. If the target is missing or ambiguous, stop before writing and identify what is needed. Never select, substitute, split or batch tickets.

Read the ticket, project instructions and directly relevant implementation. Use the static fields `id`, `title` and `depends_on` and honor extensions explicitly defined by the project entry point. Require no strategy, risk score or runtime status. Consult specs and references for concrete questions. Skip interviews and upstream design review.

Verify repository facts and the actual outputs needed from prerequisites. IDs and checkmarks prove nothing about readiness. When reality differs, trace behavior or symbols through moves and renames. Check that any replacement fulfills the same contract before relying on it.

## Deliver within authority

Make the changes. Respect prescribed verification methods, baselines, order, exclusions and recovery instructions. Otherwise make engineering decisions autonomously following project conventions. Investigate surprises and try permitted recovery or another route where the ticket leaves room. Avoid mid-task decision requests. Leave direction, preference, experience judgments and new permissions to the user before or after execution.

Invocation grants no extra authority. Host restrictions always apply. If a prerequisite is genuinely absent, contracts conflict or further authorization is necessary, stop the affected work. Never implement a prerequisite ticket. Keep atomic deliverables together even if only one part is blocked. Complete and verify any authorized, genuinely independent work that preserves existing commitments.

## Match evidence to behavior

From the goal, constraints and acceptance criteria, derive what must happen, what must never happen and what must remain unchanged. Judge this independently of the implementation. Listed cases may only be examples. Tie every additional counterexample to an existing commitment.

For consequential behavior, ask what plausible mistake could still pass. Check whether existing observations would expose it. Keep original cases and assertions. If needed, vary a key premise in a separate check, e.g. make normally consistent records disagree or omit optional evidence. Check whether setup itself creates, repairs or supplies the condition under test. Compare user-visible results, actual side effects and preserved state against the contract.

Reuse effective checks. Weigh reach, reversibility, how easily errors could escape detection, existing coverage and feedback speed. Use the lightest method that supports the claim. Combine methods within a ticket and adapt as evidence changes.

- For a defined outcome, implement simple reversible edits directly with proportionate checks. Ordinary features can be verified as a whole. Add lasting tests where useful.
- For unknown external behavior, compare controlled cases that distinguish plausible outcomes. Native lack of support can answer an exploratory question. Verify any safeguards you build separately.
- For behavior to preserve, establish a credible passing baseline before editing and repeat the same checks at the same boundary afterward.

Prefer Red-Green when an early failure reproduces a defect, exposes a consequential mistake or guides a safeguard. Confirm why it failed before fixing and rerunning under the same conditions. Setup failure cannot demonstrate the defect. A missing new function alone usually tells little.

Focus checks during iteration and run relevant regressions before delivery. Preserve unexpected observations. Never change conditions, relax assertions or lower requirements to obtain a pass.

## Decide whether the whole ticket is complete

Even if prescribed checks pass, keep investigating within authority while a key commitment lacks support. Fix errors and verify again. If a material gap remains, explicitly report the ticket incomplete, even when independent parts pass. Untested combinations alone need not block delivery.

Briefly report results, verified scope, key evidence and limits. Keep claims within the evidence. Distinguish real runs, simulations, unchecked items and pending human judgments. For blockers give evidence examined, unfinished work, cause, impact and what would enable resumption. Explain method choices only when they materially affect evidence, risk or scope.
