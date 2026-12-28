# To Tickets

A pure-local planning-to-execution boundary skill that breaks a plan, spec, or conversation into dependency-ordered Markdown tickets without coupling to external issue trackers or downstream control flows.

## Language

**Phase**:
A delivery stage defined by an independently valuable outcome and its completion criteria. It may span several **Rounds**.
_Avoid_: Ticket batch, dependency level, mandatory approval gate

**Round**:
The scope of autonomous work leading to one human feedback point, bounded by what the user needs to judge, commitments due for that trial and constraints already in force. The user can reassess direction at that point.
_Avoid_: Dependency level, ticket batch

**Ticket**:
A standalone local Markdown work unit sized for a single fresh agent context window. It describes the required outcome and inputs, the **Worker**’s authority (including **Editable Scope**) and the evidence needed for acceptance.
_Avoid_: Issue, task, card, subtask

**Editable Scope**:
The part of a project a **Worker** may change to fulfill a **Ticket**, bounded by its engineering responsibility and applicable permissions. Authority to inspect resources, run operations or cause external effects is separate from authority to edit.
_Avoid_: Read access, exhaustive file list

**Ticket Index**:
The authoritative list of **Tickets**, their locations and their direct **Blocking Edges** for one **Round**. Each **Round** has its own ticket directory and local ticket IDs, with a link from the index to the source Spec when one exists.
_Avoid_: Execution log, progress tracker

**Orchestrator**:
The agent that dispatches **Tickets** to **Workers** using the **Ticket Index**, coordinates verification and reports remaining commitments. For Spec-based work it updates delivery progress from the available evidence.
_Avoid_: Coordinator

**Worker**:
The agent responsible for implementing and verifying an assigned **Ticket**, choosing local implementation steps within its authority and reporting the outcome to the **Orchestrator**.
_Avoid_: Planner, scheduler

**Tracer Bullet**:
A working end-to-end path that tests a key uncertainty early and forms a basis for further development. A **Vertical Slice** can serve this purpose, and the path and its evidence can guide expansion across **Rounds** and **Phases**.
_Avoid_: Mandatory first **Ticket**, automatic human approval gate, throwaway prototype

**Vertical Slice**:
A narrow, complete, end-to-end verifiable increment spanning every layer or artifact a behavior actually touches, rather than a horizontal single-layer change.
_Avoid_: Horizontal slice, layer task

**Blocking Edge**:
A direct dependency in the **Ticket Index** requiring one **Ticket**’s verified result to be available to another before work on the latter can start.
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
A repository-root instruction file (`AGENTS.md` or `CLAUDE.md`) that may declare a project's **Ticket** directory path.
_Avoid_: Config file, manifest

**References**:
An optional section in a **Ticket** listing lightweight relative pointers to upstream source documents (such as a parent spec) and constraining ADRs, without duplicating their prose.
_Avoid_: Context, Parent
