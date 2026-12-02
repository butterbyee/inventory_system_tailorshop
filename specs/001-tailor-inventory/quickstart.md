# Quickstart

Requires Node.js 24.13+. From the repository root in PowerShell:

```powershell
npm.cmd install
npm.cmd run dev
```

Open http://localhost:5173. Sign in as **admin@threadstock.local / Admin123!**. This is the only demo account.

1. Inventory opens automatically. Search Cotton twill and select it to inspect stock and history.
2. Choose Stock in, add 2.5 meters, and save. Reference/notes are optional.
3. Choose Stock out, enter 1.25 meters, check the resulting balance, and save.
4. Open Stock history to find both entries.
5. Use Inventory > Excel tools > Import > Download Excel template. Replace its example with a unique material code, preview the workbook, then confirm.
6. Use Excel tools > Export to download inventory, or Export history from Stock history.
7. In Settings, edit the administrator's display name or expand optional Suppliers.

Adding a material requires its basic stock details. Expand More details (optional) for color, cost, location, supplier, or notes. Use Correct count in material details for physical stock corrections.

Existing databases retain their administrator's credentials and stock data. Other accounts are disabled and no new accounts can be created. Historical recorder names remain in old stock records.

The original workbook is still needed to finalize sheet/column mapping. The import template is provisional. Validation commands and setup notes are in ../../README.md.
