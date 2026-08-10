# Domain docs

This repository uses a single-context domain documentation layout.

## Before exploring

- Read `CONTEXT.md` at the repository root when it exists.
- Read relevant ADRs under `docs/adr/` when they exist.
- Proceed silently when these files do not exist. Domain modeling creates them when shared vocabulary or durable decisions are resolved.

## Vocabulary

Use the terms defined in `CONTEXT.md` in specifications, issue titles, tests, and implementation. If a required term is missing, reconsider whether it is needed or record the domain gap for modeling.

## Architecture decisions

Surface conflicts with an existing ADR explicitly. Do not silently override a recorded decision.
