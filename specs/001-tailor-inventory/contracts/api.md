# API contract

All endpoints start /api. JSON errors return {error}. Authenticated routes require the single active administrator's session cookie. There is no account creation API. Writes verify local Origin when present.

| Method | Path | Behavior / permission |
| --- | --- | --- |
| POST | /auth/login | email/password, establish session |
| GET | /auth/me | current user or 401 |
| POST | /auth/logout | revoke session |
| GET | /workspace | items, movements, suppliers, categories, units, current administrator; no user roster or roles |
| GET | /backup | authenticated no-store SQLite snapshot, including account/session data; online backup includes committed WAL data; temporary files are cleaned on success/failure |
| POST | /items | validated material and opening balance; administrator |
| PATCH | /items/:id | metadata only; administrator; optional expectedUpdatedAt rejects stale edits with 409 (always sent by the UI) |
| POST | /movements | itemId, type, quantity, expectedQuantity, reference, reason; administrator |
| POST | /suppliers | create validated supplier; administrator |
| PATCH | /suppliers/:id | edit supplier; administrator |
| PATCH | /profile | update own display name |
| GET | /export/inventory | XLSX, trimmed q/category/status/supplier filters; supplier=unassigned includes materials without a supplier |
| GET | /export/restock | XLSX low/empty stock matching inventory filters, exact gap to low stock level, separate units and supplier contact details |
| GET | /export/movements | XLSX ledger; q/type/from/to/item filters match Stock history; item is a material ID; ISO dates include complete Philippine calendar days; invalid/reversed ranges return 400 |
| GET | /import/template | XLSX example and instructions |
| POST | /import/preview | multipart file, row-level preview; administrator |
| POST | /import/confirm | multipart file, validate again, atomic all-new SKU import; administrator |
| GET | /health | local service health |

Validation: quantities 0..1,000,000 with up to three decimals (whole numbers for countable units); unit cost up to 10,000,000 with two decimals; bounded text; unique SKU/email; known categories/units. Imports max 4 MB / 1,000 rows, no duplicate or existing SKUs. Invalid input 400, unauthorized 401, forbidden 403, missing 404, conflict 409, throttling 429.

Existing database upgrade: keep the earliest administrator (or the already-active administrator on later starts), disable all other logins and sessions, and preserve historical recorder rows. Fresh databases seed one administrator. Account routes return 404.
