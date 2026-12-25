Vietnamese version: [`README.md`](README.md). The two versions match section by section; whenever one changes, change the other in the same commit.

# Shared contracts and data

This folder holds data types, the price table and API contracts shared by the door iPad ticket page, api-gateway, payment and other parts of Cumulus Corner.

## Layout

- `schemas/` — source of truth for types (JSON Schema 2020-12). `common.schema.json`: `Text`, `Lang`. `package.schema.json`: `Package`, `Catalog`. `pos.schema.json`: ticket-page contract types. `staff.schema.json`: staff-board contract types. `upload.schema.json`: upload-page session and file-slot types. `print.schema.json`: print jobs and printers.
- `data/` — shared data, e.g. `packages.json` (the five shoot packages; full description in plan section 8.7 for the ticket page).
- `api/` — API contracts per page. Ticket page: [`api/pos.md`](api/pos.md) (Vietnamese), [`api/pos.en.md`](api/pos.en.md) (English), OpenAPI [`api/pos.openapi.yaml`](api/pos.openapi.yaml). Staff board: [`api/staff.md`](api/staff.md), [`api/staff.en.md`](api/staff.en.md), OpenAPI [`api/staff.openapi.yaml`](api/staff.openapi.yaml). Upload page: [`api/upload.md`](api/upload.md), [`api/upload.en.md`](api/upload.en.md), OpenAPI [`api/upload.openapi.yaml`](api/upload.openapi.yaml). Download page: [`api/download.md`](api/download.md), [`api/download.en.md`](api/download.en.md), OpenAPI [`api/download.openapi.yaml`](api/download.openapi.yaml). Digital files from the booth to the cloud: [`api/media.md`](api/media.md), [`api/media.en.md`](api/media.en.md), OpenAPI [`api/media.openapi.yaml`](api/media.openapi.yaml). Printing: [`api/print.md`](api/print.md), [`api/print.en.md`](api/print.en.md), OpenAPI [`api/print.openapi.yaml`](api/print.openapi.yaml). Shop gateway: [`api/gateway.md`](api/gateway.md), [`api/gateway.en.md`](api/gateway.en.md).

Photo frame coordinates live under `layout/` (per docx 4.5), not in this folder.