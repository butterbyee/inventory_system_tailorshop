# Feature Specification: Simple tailor-shop inventory

**Updated**: 2026-12-02

**Status**: Local implementation; original workbook mapping pending source file
**Current scope**: A simple local inventory system with one administrator and no other users. This supersedes the earlier multi-user, dashboard, and reports requirements.

## User scenarios

1. The administrator signs in and lands on Inventory. Search by material name/code/color/location/supplier, filter by category or low/out-of-stock status, sort, and inspect a material.
2. Add or edit a material. Essential stock fields stay visible; color, cost, storage, supplier, and notes are optional.
3. Record Stock in or Stock out with a material and quantity. Reference and notes are optional. Keep current and resulting balances visible.
4. Correct a physical count from material details, with a reason. A stale count must fail without changing stock.
5. Browse Stock history, filter changes, and export the complete ledger. Use Inventory > Excel tools for template download, validated preview/import, or inventory export.
6. Use Settings to edit the administrator's display name or manage optional suppliers.

## Requirements

- Exactly one active administrator can sign in. No role picker, staff/viewer access, account roster, or account creation API.
- Fresh databases seed one administrator. Upgrade existing databases by retaining the earliest administrator, disabling all other logins and sessions, and preserving all inventory, supplier, and movement records. Historical recorder names stay intact.
- Persist materials, suppliers, sessions, and stock movements in local SQLite.
- Receive and issue stock atomically. Reject negative balances, stale counts, invalid quantities, duplicate codes, and invalid suppliers.
- Preserve fractional meters to three decimal places and use whole quantities for countable stock.
- Search, filter, sort, and paginate Inventory. Keep stock units visible.
- Make additional material details and Excel tools available through disclosure controls.
- Validate all Excel rows again during confirmation and commit all rows together.
- Keep only Inventory, Stock history, and Settings screens; remove the separate overview, chart, reports, and supplier page.
- Retain the brown administrative identity, visible focus, dialog containment, responsive navigation, and horizontally scrolling tables.
- Run on localhost. No deployment is part of this change.

## Success criteria

The administrator can complete add/edit, stock in/out, count correction, optional supplier maintenance, and Excel round trips. Old non-admin credentials and sessions cannot access the app; extra administrator creation is unavailable. Migration preserves exact balances and old recorder names across restart. Desktop and narrow mobile views remain operable without page overflow.

The original Excel workbook is still needed to finalize its exact sheet/column mapping; the provided template remains provisional.
