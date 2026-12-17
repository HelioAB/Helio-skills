# To Tickets

A pure-local planning-to-execution boundary skill that breaks a plan, spec, or conversation into dependency-ordered Markdown tickets without coupling to external issue trackers or downstream control flows.

## Language

**Phase**:
A group of work with a shared, verifiable outcome expected to yield information that could change the next plan. Replanning draws on the relevant results actually available in the repository and any new decisions or feedback.
_Avoid_: Ticket batch, dependency level, mandatory approval gate

**Ticket**:
A standalone local Markdown work unit representing one **Vertical Slice** or one step of an **Expand–Contract** refactor, sized for a single fresh agent context window and declaring its **Blocking Edges**.
_Avoid_: Issue, task, card, subtask

**Vertical Slice**:
A narrow, complete, end-to-end verifiable increment spanning every layer or artifact a behavior actually touches, rather than a horizontal single-layer change.
_Avoid_: Horizontal slice, layer task

**Blocking Edge**:
A static dependency declared in a **Ticket** stating that another **Ticket** must complete before this one can start.
_Avoid_: Parent link, soft ordering

**Frontier**:
The set of unstarted **Tickets** whose **Blocking Edges** are all satisfied and that can therefore proceed in parallel.
_Avoid_: Backlog, queue

**Prefactoring**:
Preparatory structural cleanup placed in an earlier **Ticket** so subsequent feature **Vertical Slices** can land cleanly.
_Avoid_: Cleanup task, tech debt

**Wide Refactor**:
A mechanical change whose blast radius spans the codebase such that no single **Vertical Slice** can land green, handled via **Expand–Contract** instead.
_Avoid_: Big-bang refactor

**Expand–Contract**:
A migration sequence for a **Wide Refactor** that adds the new form beside the old (expand), migrates callers in green batches blocked by expand, and deletes the old form (contract) once every batch completes.
_Avoid_: Flag-day cutover

**Entry File**:
A repository-root instruction file (`AGENTS.md` or `CLAUDE.md`) that may declare a project's **Ticket** directory path and optional project-specific frontmatter fields.
_Avoid_: Config file, manifest

**References**:
An optional section in a **Ticket** listing lightweight relative pointers to upstream source documents (such as a parent spec) and constraining ADRs, without duplicating their prose.
_Avoid_: Context, Parent
