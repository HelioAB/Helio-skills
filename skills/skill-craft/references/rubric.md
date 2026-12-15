# Design and review rubric

Identify the goal, independent modes, deliverables and behavior the user relies on. What does the skill add to likely unaided model behavior? Label that comparison as inference unless tested. Separate source facts, predictions and observed outcomes. Use the dimensions where relevant without a scorecard.

## Findings

Keep checker facts and severity. Distinguish Open Spec requirements, host compatibility and engineering advice independently of severity.

- **Blocker** breaks minimum usability or guarantees failure.
- **Major** materially harms structure, triggering, portability or execution.
- **Minor** offers a limited but concrete improvement.
- **Info** records compatibility or structural notices such as host extensions and auxiliary directories.

For each proposed fix, locate the evidence (file and line or section), explain the impact and give the smallest effective change, expected benefit, possible loss and how to check it. Explain justified exceptions to static warnings. When nothing substantive needs fixing and checks are complete, pass briefly with any Info. Avoid cosmetic rewrites.

## D1. Structure

Use checker results for layout, frontmatter and stray files. Does each resource serve the skill's responsibilities?

## D2. Links and paths

Use forward slashes. Beyond broken links and orphan files, check that links lead to the intended instructions, commands have a clear base directory and MCP names identify the server and tool.

## D3. Progressive disclosure

Trace typical calls from discovery metadata through the entry and every required read to mode- or step-specific material. Which unrelated branches load together? Moving mandatory text into a reference saves no reading and adds a lookup. Keep cohesive material together. Isolate substantial conditional branches when avoided reads outweigh extra calls and the risk of missing instructions. Link them directly from SKILL.md with loading conditions. Judge optional cross-links and tables of contents by lookup value.

## D4. Invocation

Establish the invocation policy first. For automatic selection test intent, scope, missed requests and likely false matches against adjacent tasks. For manual use a short function plus the invocation condition may suffice. Preserve useful exclusions and avoid adding recall keywords. Give realistic positive and near-miss examples with reasons only on request or to resolve ambiguity.

## D5. Necessity and precision

Test whole rules, sections and examples. What specific failure would removal cause? Weigh evidence from past runs, likelihood, consequence, reversibility and upkeep. Keep user-specific decisions, non-obvious knowledge and proven exceptions. Serious risks like accidental deletion justify safeguards even without prior incidents.

Remove common knowledge, obsolete patches and examples that teach nothing new. Merge repeated intent. Before generalizing cases into a principle, test counterexamples, exceptions and limits of authority. For example, approval to draft a message does not authorize sending it.

## D6. Freedom and scripts

Question prescribed reasoning, step order, layout and option counts even in short skills. Give criteria for open choices. Honor personal preferences as such and keep exact requirements for fragile operations and downstream formats, even when long. Consider scripts for repeated deterministic calculation or validation. Specify when to run versus read them. Check CLI help, useful errors and exit codes without raw crashes.

## D7. Anti-patterns and portability

Look for stale dates, one-task assumptions and undocumented dependencies on host syntax. Count a one-off patch once across D5 and D7. Rate actual execution failures separately from extension notices.

## D8. Completion and verification

Define observable success and who decides when to continue or stop. Before simplifying, identify behavior to preserve and changes requiring approval. Pick the smallest risk-based regression cases, including known failures. A test cannot replace a runtime safeguard. Check the resulting state before claiming an action succeeded. Track approved differences and remaining uncertainty. Bytes, token estimates and static passes alone cannot establish better execution.
