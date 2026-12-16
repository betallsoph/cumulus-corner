Vietnamese version: [`README.md`](README.md). The two versions match section by section; whenever one changes, change the other in the same commit.

# Shared contracts and data

This folder holds data types, the price table and API contracts shared by the door iPad ticket page, api-gateway, payment and other parts of Cumulus Corner.

## Layout

- `schemas/` — source of truth for types (JSON Schema 2020-12). `common.schema.json`: `Text`, `Lang`. `package.schema.json`: `Package`, `Catalog`. `pos.schema.json`: the remaining ticket-page contract types.
- `data/` — shared data, e.g. `packages.json` (the five shoot packages; full description in plan section 8.7 for the ticket page).
- `api/` — API contracts per page. Ticket page: [`api/pos.md`](api/pos.md) (Vietnamese), [`api/pos.en.md`](api/pos.en.md) (English), OpenAPI [`api/pos.openapi.yaml`](api/pos.openapi.yaml).

Photo frame coordinates live under `layout/` (per docx 4.5), not in this folder.