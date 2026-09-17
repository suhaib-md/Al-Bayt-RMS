# RMS UI and UX handoff

**Status: proposed RMS adaptation.** This document extends the extracted website styles for the SRS workflows. The visual reference is a design prototype with sample data, not a functional POS and not evidence of client approval.

## 1 Carry forward the identity

Preserve midnight, gold and cream; retain sand dividers, Playfair page titles and Inter controls. Use mostly 0–4 px radii. Reserve wide uppercase tracking for short section labels and major actions. The POS should have compact working space, explicit operational feedback and stable action placement.

The app root is `.ab-rms`. `tokens/rms.css` supplies semantic variables and reusable CSS recipes. Website-source CSS and the proposed extension remain separate. English labels and English print content follow the SRS; branding on screens does not introduce additional print-language requirements.

### Semantic colour mapping

| Role | Token | Value or source |
| --- | --- | --- |
| App canvas | `--rms-canvas` | Cream |
| Surface | `--rms-surface` | White |
| Navigation frame | `--rms-frame` | Midnight |
| Primary foreground | `--rms-text` | Midnight |
| Secondary readable text | `--rms-muted` | Proposed `#706758` |
| Accent text on light | `--rms-accent-text` | Proposed `#80621F` |
| Primary button fill | `--rms-primary` | Gold; midnight text |
| Control outline | `--rms-control-border` | Proposed `#938675` |
| Decorative divider | `--rms-divider` | Sand |
| Success or ready | `--rms-success` | Proposed `#44603B` |
| Warning or pending | `--rms-warning` | Proposed `#80621F` |
| Danger or failure | `--rms-danger` | Proposed `#9D4029` |
| Informational | `--rms-info` | Proposed `#385A75` |

Gold remains the brand accent but should not carry 12–14 px totals on white. Use midnight for amounts; darker accent for secondary emphasis. Every status has a text label and may have an icon. Semantic status colours must not be confused with dietary indicators.

## 2 Global layout

At 1280 px and above: fixed-width 208 px midnight navigation, 64 px workspace header, 24 px content padding, and flexible content. POS uses flexible menu plus 360 px summary with 24 px gap. At the target 1366 by 768 viewport, the shell and summary must remain usable without horizontal page scrolling.

At 1024–1279 px: navigation collapses to a labelled compact rail or drawer and the summary may reduce to 320 px. At 768–1023 px: header navigation drawer, menu and summary displayed through explicit tabs or a slide-over; a persistent summary button shows current count and amount. Under 768 px: one-column workflows with 16 px padding and a bottom summary action. Mobile supports secondary workflows and previews; the desktop POS layout remains the primary target.

Use CSS `minmax(0,1fr)` and `min-width:0` for flexible columns. Tables may have their own labelled horizontal scroll region; surrounding pages must not overflow. Sticky summary actions need bottom safe-area padding and sufficient content clearance.

### Typography and density

Page heading: Playfair 28–30 px / 36 px, weight 400. Panel heading: Inter 16 px / 24 px, weight 600. Body and interactive labels: Inter 14 px / 20 px minimum for the dense desktop mode. Primary quantities and money: 16–20 px tabular numerals. KDS ticket number: 24 px; item name: 18–20 px. Metadata: 12 px only when noncritical. Default controls and icon-button hit areas are at least 44 px high and wide where applicable.

### Navigation and continuity

Sections: Overview, POS, Tables, Kitchen, Bills, Reports, Menu and Settings. Each shows the active section with gold fill or a clear gold rule plus text. Header carries page title, current business day, staff identity, local connection status and lock action. Save state remains visible near the order reference. Do not hide unsaved or disconnected work behind a toast.

## 3 Screen specifications

### Sign in and lock

Compact cream/white credential panel against midnight framing; approved brand wordmark above. Identify staff before PIN entry. Owner password route is separate. Fields have visible labels, masked values, validation and lockout text. Show the current device identity and connectivity without revealing private transaction data. Unlock returns to the saved workflow only after reauthorisation. Provide a keyboard-accessible recovery route.

### Overview

Four summary cards: invoiced sales, confirmed collections, active orders and occupied tables. Each amount has a business-day label and tax basis. Below: active-order list, kitchen delay overview and persistent backup/printer alerts. Summary cards use white with sand outlines, 20 px padding and restrained gold accents. A “New order” action stays at the top. Empty day state explains how to open trading rather than displaying unexplained zeroes.

### POS

Left: order type, table/session context, search field, category chips and selectable item cards. Right: order reference, saved indicator, unsent and sent item groups, quantities, modifiers, charges and totals. Keep “Send KOT” separate from “Preview bill” and payment actions. Sent lines show their batch and require an amendment flow for cancellation. A disabled item displays “Unavailable”; no opaque grey-only cue.

Variant selection uses a labelled dialog with required choices and an explicit “Add item” action. Paid modifiers show their amounts before addition. Notes belong to the item or order with a visible distinction. Item names may wrap two lines in the menu, but full names and modifiers are readable in order details. Images are optional; text-only mode is the default practical choice for offline use.

Operational states: no order, empty order, saved draft, pending save, save rejected, conflict, disconnected, KOT queued, KOT adapter accepted, print uncertain and kitchen amendment awaiting acknowledgement. Menu browsing remains possible while connection state warns that saves cannot be confirmed. Disable repeat submission during a pending operation, while preserving the SRS retry identity.

### Tables

Tiles in an adaptive grid, minimum width 140 px, minimum height 116 px, 16 px gap. Show table label, state text, party size and elapsed session time. Free: neutral/olive cue; occupied: midnight text with gold cue; bill requested: warning; awaiting clearance: plum/neutral cue. Colour is never the only label. Select a tile to show the running session or a seat-guests dialog.

Transfer and merge use source/target previews and an explicit confirmation. A conflict dialog explains that another operator changed the table and offers refresh/review. Closing a paid table waits for fulfilment and departure according to the SRS.

### Kitchen

Card grid with 16 px gaps; minimum card width 260 px. Header shows KOT number, table/takeaway reference and elapsed time. Item text 18–20 px, quantity in a fixed aligned slot, modifiers immediately below. Visual priority border plus “New”, “Preparing”, “Partially ready”, “Ready” or “Amended” text. Thresholds come from settings, not colour hardcoding. “Mark preparing” and “Mark ready” remain large and consistent.

Dark KDS is optional styling on `.ab-rms[data-theme='dark']`: midnight canvas, charcoal panels, cream main text and warm-gray supporting text. Positive/warning/danger foregrounds lighten specifically for dark surfaces. Keep connection and sound-enabled indicators persistently visible. Reduced-motion mode replaces flashing with a stable high-contrast amendment label. Completed cards leave the queue but stay in history.

### Billing and payment

Draft preview displays the exact line items, taxes, discounts, charges and rounding. Draft/final/duplicate labels must be prominent. A payment dialog shows the amount due at 24–30 px, payment-method choices, amount tendered, change or balance, and a clear confirmation action. Manual UPI confirmation includes an explicit verification step. “Awaiting confirmation” must not share the success treatment.

Split-by-item uses checkboxes with quantities and a continuously reconciled remainder. Split payment shows method, amount and status rows under one invoice. Credits and refunds display original document links, reason, approval identity and execution status. Use the danger treatment only for actions that need attention, not all ordinary settlement actions.

### Bills and reports

Searchable list with date/business-day filters, payment status filter, row count, empty-result message and clear-filter action. Table header uses small uppercase Inter; money is right-aligned, tabular, and never truncated. Long names wrap or open detail. Sort controls announce direction. CSV/PDF export shows current filters and pending state. Reprints show the original invoice number and “Duplicate” preview.

Reports distinguish invoiced sales from collections. Charts need labels, text summaries and a table alternative. Use gold/midnight/olive/plum series with direct labels, not colour-only legends. Loading preserves filter state; failed exports offer retry without implying that a file was produced.

### Menu administration

List English operational name, portion, current price, source revision and local availability. Show Sanity-owned fields separately from local operational controls. Availability changes show pending publication and last sync time. Expiring local price overrides carry a visible label, reason and expiry. Do not present a local saved state as successful website publication.

### Settings backup and day close

Settings have sections for restaurant, staff, tax, printers, business day, sync and backup. Critical changes require validation and appropriate approval. Printer cards show known healthy, unavailable or unknown, plus test print and queue. Backup panel shows separate timestamps for local and external copies.

Day close is a guided sequence: review outstanding work, count cash, inspect variance, confirm exceptions, then close. Never hide unresolved work in a collapsed default panel. Restore uses a blocking maintenance dialog with backup timestamp, compatibility result and recovery consequences before approval. The design should follow SRS recovery rules rather than invent an easy destructive reset.

## 4 Shared component contracts

| Primitive | Required props and states |
| --- | --- |
| Button | Variant, size, disabled, pending, leading icon; native button type; prevent duplicate action; labelled pending state |
| Field | ID, visible label, optional hint, required, error, disabled; linked description and aria-invalid |
| Status badge | Semantic tone, visible label, optional icon; no click behaviour unless a real button |
| Panel | Title, optional description/actions, content; no unnecessary nested card borders |
| Quantity control | Item label, value, min/max, disabled, increment/decrement; pending server state separate |
| Dialog | Title, description, cancel/confirm labels, safe focus placement, Escape policy, focus trap and return |
| Table tile | Table/session labels, state, elapsed, selected, action; accessible button name |
| Ticket card | KOT reference, batch, items, elapsed, urgency, fulfilment state and action callbacks |
| Data table | Caption, headers, sort state, row action, empty/loading/error states and exact money formatting |
| Persistent banner | Connection/printer/backup state, severity, explanation and recovery action; dismissal only when safe |

Primary action: gold/midnight. Secondary: white/midnight with control border. Danger: dark terracotta/white. Loading: retain width, show verb such as “Saving…” and aria-busy. Disabled: retain readable reason nearby, with no hover feedback. Focus: 2 px midnight outline offset 3 px on light; gold or cream on dark.

## 5 Interaction and accessibility rules

Use 150 ms colour/border changes to match the website. Proposed panel transitions may use 180 ms; avoid animating financial values, scrolling work away or moving primary actions. Respect `prefers-reduced-motion` with immediate transitions and nonanimated scrolling.

All controls must work with keyboard. Native buttons activate with Enter/Space. Disclosure controls use aria-expanded and aria-controls. Filter buttons use aria-pressed when appropriate. Dialog opening focuses the first meaningful safe control; closing restores trigger focus. New save/payment results use a polite live region; critical blocking failures use an alert sparingly.

Tab order follows visual reading order. Errors are linked to fields and summarised after submission. Do not require hover to read modifiers or full invoice amounts. At 200 percent zoom, content may stack; no essential actions may disappear. Essential touch controls use a project target of 44 px, which is intentionally larger than WCAG 2.2 AA's 24 px minimum target criterion and its exceptions. [W3C target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum)

Normal text should meet 4.5:1 contrast; large text 3:1. The calculated pairs in `reference/contrast.json` help choose tokens, but do not replace end-to-end testing of actual states, opacity and images. [W3C contrast technique](https://www.w3.org/WAI/WCAG22/Techniques/general/G18.html)

## 6 Printing style

Screen typography is not the thermal-printer typography contract. English-only 80 mm output uses printer-supported fonts, black on white, clear hierarchy, aligned quantities/amounts and prominent document type. Avoid backgrounds, colour-dependent states, faint sand dividers and decorative wide tracking. “DRAFT BILL”, “DUPLICATE” and “KOT AMENDMENT” must remain recognisable on the actual printer. Use INR if its character set cannot reliably print the rupee symbol.

## 7 Handoff acceptance checklist

- Approve visual identity and proposed semantic colours independently from business scope.
- Verify 1366 by 768 POS, 1024 px tablet, 768 px portrait and 390 px mobile layouts.
- Confirm full item names, long modifiers, large amounts, empty menus and unavailable variants remain legible.
- Verify keyboard-only operation, visible focus, associated field errors and modal focus return.
- Verify pending, disconnected, conflict, printer-uncertain and payment-unverified states have distinct copy and actions.
- Confirm local fonts and critical icons work with internet disabled.
- Confirm no visual success state precedes the correct backend acknowledgement.
- Print real English KOT and bill samples before finalising thermal spacing and line widths.

Suggested implementation sequence: import tokens and fonts; build accessible primitives; implement shell and POS; then KDS/tables; then settlement, reports and settings. Keep the source snapshot untouched as an audit reference.
