---
name: Thread & Stock
description: A simple inventory workspace for one tailor-shop administrator.
colors:
  accent: "#3157c8"
  accent-hover: "#2747ad"
  gradient-start: "#2563eb"
  gradient-end: "#7c3aed"
  rail: "#122a58"
  rail-end: "#4c2e80"
  rail-middle: "#283b86"
  nav-active: "#4964b9"
  rail-hover: "#344b91"
  rail-text: "#f7f9ff"
  rail-muted: "#d6def7"
  rail-accent: "#b6d8ff"
  ink: "#1f2940"
  muted: "#56647e"
  canvas: "#f3f6ff"
  surface: "#ffffff"
  surface-tint: "#f8faff"
  line: "#dfe5f1"
  input-line: "#c9d3e5"
  soft: "#eef2fb"
  focus: "#4263d4"
  selection: "#dce6ff"
  scrollbar: "#adbce0"
  positive: "#397050"
  negative: "#a1463c"
  status-good-ink: "#356647"
  status-good-bg: "#ecf3eb"
  status-low-ink: "#79500f"
  status-low-bg: "#fbf0d6"
  status-out-bg: "#f9ece7"
  balance-ink: "#4b6846"
  balance-bg: "#eff3e9"
  error-ink: "#973d32"
  error-line: "#e7ccc2"
gradients:
  sidebar: "linear-gradient(160deg, #122a58 0%, #283b86 52%, #4c2e80 100%)"
  primary: "linear-gradient(110deg, #2563eb, #7c3aed)"
  primary-hover: "linear-gradient(110deg, #1e4fd6, #6d28d9)"
  navigation: "linear-gradient(110deg, #315fbe, #6b45b0)"
  canvas: "linear-gradient(135deg, #eff5ff 0%, #f5f3ff 55%, #eff8fb 100%)"
  header: "linear-gradient(110deg, #ffffff, #eef2ff)"
  login: "linear-gradient(135deg, #dbeafe 0%, #ede9fe 52%, #eff8ff 100%)"
  detail: "linear-gradient(110deg, #eef4ff, #f3eefe)"
typography:
  headline:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 640
    lineHeight: 1.25
    letterSpacing: "-0.03em"
  mobile-headline:
    fontSize: "1.5rem"
  drawer-title:
    fontSize: "1.375rem"
  brand:
    fontSize: "1.25rem"
  title:
    fontSize: "1.125rem"
  body:
    fontSize: "1rem"
  control:
    fontSize: ".875rem"
  secondary:
    fontSize: ".8125rem"
  metadata:
    fontSize: ".75rem"
  balance:
    fontSize: "2rem"
rounded:
  control: "7px"
  panel: "12px"
  status: "5px"
---

# Thread & Stock design system

Updated 2026-12-02 for the user's gradient theme request. Use a navy-to-violet navigation rail, blue-to-violet primary buttons, soft blue/lilac page backgrounds, white tables, self-hosted Geist, and explicit units. Keep the simple single-admin workflow.

## Daily workflow

Inventory is the starting screen. Its heading offers Stock in, Stock out, and Add material. The main table contains material name/code/color, category, on-hand quantity with its low-stock threshold, status, and a details action. Cost, storage location, and supplier are available in material details and Excel exports.

The only other main page is Stock history. Settings is a secondary link containing the administrator's display name and a collapsed supplier section. There is no dashboard, chart, reports page, account list, role selector, or account creation form. The login is one compact form centered on the soft blue-to-lilac gradient canvas.

All materials, Low stock, and Out of stock tabs provide counts. Low stock includes empty stock. A category selector and search sit above the table. Excel tools expands only when import/export is needed.

## Forms

Adding a material asks for name, material code, category, stock unit, opening quantity, and low-stock level. Color, unit cost, location, supplier, and notes live under More details (optional). Collapsing this section must preserve its values on save.

Stock in/out asks for a material and quantity, with current stock and a live resulting balance. Reference and notes are optional. Correct count is available from material details; it requires a reason and verifies the expected balance on the server.

Use the existing native dialog drawer to protect editing focus. Keep its header and action row fixed within the drawer, with a scrolling body. Preserve Escape dismissal and visible keyboard focus.

## Layout and type

The desktop rail is 224px, the top bar 66px, and main gutters 32px. Main content is capped at 1600px. Below 1100px, heading actions move beneath the title and search takes a full toolbar row. Below 760px, navigation becomes a 242px off-canvas drawer, main gutters become 16px, and heading actions wrap.

On desktop, the inventory table has a 680px minimum width. On mobile, show material and quantity with stock status in two columns, keeping the balance visible without horizontal scrolling. Category, full status, and the extra details icon stay in the desktop table; selecting the material opens all details. Stock history retains its wider ledger and scrolls within its container. Position scrollers so screen-reader labels remain contained.

Use a 16px root and rem sizes, with 14px controls and records, 13px supporting text, and 12px metadata. Keep quantities right-aligned with tabular numerals and explicit units. Form controls are 42px high; regular buttons are at least 40px high.

## States and surfaces

Keep panels flat with a fine cool border. Status pairs text with a semantic color; color alone must never carry meaning. Low stock and out-of-stock states retain distinct words and backgrounds.

Reserve shadows for the editing drawer, transient feedback, and selected movement segment. Keep the short drawer and mobile-navigation transitions; respect reduced motion. Theme text selection, carets, scrollbars, hover, disabled states, and focus.

Stock history and Excel retain all recorded changes. Existing archived recorder identities remain data for old records, with no corresponding account-management interface.

## Gradient color roles

The sidebar owns the strongest atmospheric gradient, from navy through indigo to violet. Primary actions use the brighter blue-to-violet gradient; hover uses darker endpoints. The canvas, top bar, drawer header, sign-in page, and material balance use gentle gradients. Table and form surfaces stay white so stock records remain easy to read. Text stays a solid color. Stock success, warning, and error colors retain their existing meanings.

Secondary text on colored surfaces uses pale blue; text on light surfaces uses dark slate. Primary/hover gradients and navigation must maintain readable contrast across their full color range. Use blue focus rings on light surfaces and pale blue rings inside the sidebar. Browser chrome uses the navy theme color.
