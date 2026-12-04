# AGENTS.md

## Repository Overview

Minimal API rate-limiting and audit-log service fixture for testing `/to-tickets`.

## Conventions

- Specs live at `specs/<YYYYMMDD>-<type>-<slug>/spec.md`, where `<type>` is one of `feat`, `fix`, `refactor`, `chore`.
- Tickets live in the sibling `tickets/` directory alongside each spec: `specs/<YYYYMMDD>-<type>-<slug>/tickets/`.
- Persistent documentation:
  - Domain glossary: `docs/GLOSSARY.md`
  - Architecture Decision Records: `docs/adr/`
- Tests run via `node --test test/`.
