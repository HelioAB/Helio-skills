# AGENTS.md

## Repository Overview

Minimal usage-quota and webhook service fixture for testing `/to-spec`.

## Conventions

- Specs live at `specs/<YYYYMMDD>-<type>-<slug>/spec.md`, where `<type>` is one of `feat`, `fix`, `refactor`, `chore`.
- Persistent documentation:
  - Domain glossary: `docs/GLOSSARY.md`
  - Architecture Decision Records: `docs/adr/`
  - Explicitly excluded proposals: `.out-of-scope/`
- Tests run via `node --test test/`.
