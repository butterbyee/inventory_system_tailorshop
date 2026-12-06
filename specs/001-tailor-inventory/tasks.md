# Tasks: Tailor shop inventory

**Input**: spec.md, plan.md, research.md, data-model.md, contracts/api.md

## Phase 1: Setup

- [x] T001 Inspect references, confirm tailor-shop context, document absent workbook.
- [x] T002 Integrate official Spec Kit templates/scripts, write constitution and feature artifacts.
- [x] T003 Install local React/Express/ExcelJS toolchain and launcher.

## Phase 2: Foundation

- [x] T004 Create SQLite schema, integer quantities/costs, realistic tailor-shop seed and hashed dummy accounts in admin/backend/src/db.js.
- [x] T005 Implement session auth, write-origin checks, role guards, validation and error handling in admin/backend/src/app.js.

## Phase 3: US1 — Inventory

- [x] T006 Build responsive shell/login, dashboard, searchable/filterable/sortable inventory and material details in admin/frontend/src/.

## Phase 4: US2 — Stock movement

- [x] T007 Implement atomic receive/issue/reconcile and ledger API in admin/backend/src/app.js.
- [x] T008 Connect movement drawer, references and low-stock actions in admin/frontend/src/.

## Phase 5: US3 — Maintenance

- [x] T009 Connect item and supplier forms, admin account creation, profile editing.

## Phase 6: US4 — Excel and reporting

- [x] T010 Implement Excel export, import template, preview and atomic confirmation in admin/backend/src/spreadsheets.js.
- [x] T011 Connect reports, downloads and import review UI.

## Phase 7: Verification

- [x] T012 Test auth/roles, stock invariants, conflicts, persistence and spreadsheet round trips.
- [x] T013 Run type check, production build and desktop/mobile browser workflows.
- [x] T014 Run impeccable detector, independent finish review and design documentation.
- [x] T015 Leave localhost available, document stack/accounts/setup and workbook limitation. No deploy/push.

## Phase 8: Convergence — source-dependent follow-up

- [ ] T016 [Source-dependent] After the user provides the original Excel workbook, map its actual sheets/columns/formulas in data-model.md and contracts/api.md, then adapt admin/backend/src/spreadsheets.js and the material workflow to match. Do not infer the missing workbook's structure. This remains open while the verified provisional localhost demo is available.

## Single-admin simplification - 2026-12-02

- [x] Replace role switching and team management with one administrator login.
- [x] Enforce one active administrator and migrate legacy databases without losing stock history.
- [x] Make Inventory the starting screen and retain Stock history and Settings.
- [x] Move extra material fields, suppliers, and Excel tools behind optional disclosures.
- [x] Update API, browser workflows, setup instructions, and current contracts.

The role/account, dashboard, and reports portions of the earlier completed tasks describe the previous version and are superseded by this scope.

## Daily workflow and data protection - 2026-12-06

- [x] Detect stale material edits without changing stored stock quantities.
- [x] Filter inventory and matching Excel exports by supplier, including unassigned materials.
- [x] Filter history and exports by full Philippine calendar days and reject reversed ranges.
- [x] Export restock lists with exact gaps, separate units, and supplier contacts.
- [x] Link material details to complete history with persistent material filters.
- [x] Refresh saved data in place and keep expanded controls usable at 320px.
- [x] Recover expired downloads and explain local server connection failures.
- [x] Guard unsaved forms on panel close and page exit.
- [x] Create material variant drafts with a new code and zero opening stock.
- [x] Download private online SQLite backups and document safe manual restoration.
