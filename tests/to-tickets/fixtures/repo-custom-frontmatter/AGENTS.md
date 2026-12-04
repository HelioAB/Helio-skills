# AGENTS.md

## Repository Overview

Repository fixture whose Entry File explicitly declares extra ticket frontmatter fields for testing `/to-tickets` Entry File extension behavior.

## Conventions

- Specs live at `specs/<YYYYMMDD>-<type>-<slug>/spec.md`, with sibling `tickets/` directory.
- **Ticket frontmatter extensions**: In addition to the standard `id`, `title`, and `depends_on` fields, every ticket in this repository MUST include these extra YAML frontmatter fields:
  - `status: open` (allowed values: `open`, `in_progress`, `done`)
  - `owner: ""`
  - `area`: one of `core`, `cli`, `docs`
