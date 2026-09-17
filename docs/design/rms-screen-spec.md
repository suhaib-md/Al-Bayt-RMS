# P02.5 — RMS screen and print specification

Reviewable textual wireframes and interaction specification, not implemented UI or new screenshot evidence. Authority: [RMS handoff](../../design-system/docs/rms-ui-handoff.md), [visual spec](../../design-system/docs/visual-spec.md), [components](../../design-system/docs/components-and-interactions.md), [audit](../../design-system/docs/audit-and-differences.md), [tokens](../../design-system/tokens/tokens.json), [visual prototype](../../design-system/visual-reference.html) and [asset provenance](../../design-system/assets/PROVENANCE.md). Existing prototype images in `design-system/qa/` are design references only.

## Foundations and existing discrepancy

Use `.ab-rms`, locally bundled Inter/Playfair, midnight/gold/cream, dark semantic text, sand decorative dividers and 0–4px routine corners. Import font/brand/theme/semantic recipes as documented without copying website framework/state logic. Keep native accessible elements and explicit states. Record font licence notices for release; do not request fonts from a CDN at runtime.

**DS-01 — unresolved spec/CSS mismatch:** handoff says page heading weight 400 and panel heading 16px/24px, while `tokens/rms.css` currently uses `.ab-page-title` weight 500 and `.ab-panel-title` 18px. Both are design-system sources. Proposed resolution is handoff operational typography; this is not silently applied or approved. Resolve with user during P02 design review/P03.6 before the affected visual change. No token/reference file changed here. This narrow issue does not block architecture or P03.1 reproduction.

## Shell wireframe, 1366×768 target

```text
┌─208px navigation─┬─64px header: title | day | staff | connection | lock────┐
│ Brand           │ 24px content padding                                    │
│ Overview        │ Page heading + primary action                           │
│ POS             │ Persistent relevant operational alert                   │
│ Tables          │ Workspace                                               │
│ Kitchen         │                                                         │
│ Bills           │                                                         │
│ Reports         │                                                         │
│ Menu            │                                                         │
│ Settings        │                                                         │
└─────────────────┴─────────────────────────────────────────────────────────┘
```

At >=1280 use 208px navigation and 24px content/gaps; POS summary 360px. At 1024–1279 collapse navigation and allow 320px summary. At 768–1023 use drawer plus explicit menu/order tabs or slide-over with persistent summary button. Below 768 use one-column, 16px padding and safe-area bottom summary action. Table overflow stays inside labelled scroll regions; the page and primary actions must remain usable at 200% zoom.

## Screen contracts

| Screen | Layout / action placement | Required states and safeguards |
| --- | --- | --- |
| Sign-in/lock | Cream/white panel within midnight frame; staff identity selector before PIN; separate owner password; visible labels | Pending, invalid, timed lockout, offline, recovery route; no previous user's privileges shown after switch |
| Overview | Four cards: invoiced sales, confirmed collections, active orders, occupied tables; order list, kitchen delays and alerts below; New order at top | Date/tax basis per metric; unopened day action, no fake operational zeroes on fetch failure |
| POS | Left type/table/search/category/items; right order reference/save state, unsent/sent groups, totals and separate Send KOT/Preview bill actions | Empty, held, pending, saved, rejected, stale conflict, offline; full names/modifiers; server totals, not client authority |
| Variant/modifier dialog | Item/portion radio choices, priced extras, limits, note, explicit Add item | Required selections, invalid min/max, unavailable change, pending; focus trap/return; cancel has no mutation |
| Tables | Adaptive >=140×116px tiles, 16px gap; label/state/party/time; selected session detail | Free, occupied, bill requested, settlement, clearance; conflict review and source/target merge preview |
| KDS | >=260px tickets, 16px gap; 24px reference, 18–20px item names, aligned quantity and inline modifiers | Partial ready, amended/acknowledgement, age text, offline, sound enabled; kitchen prices/contacts never fetched |
| Draft/invoice | Document type prominent; exact line/charge/discount/tax/rounding summary; split quantities and reconciled remainder | Stale preview, missing setup/B2B fields, immutable issued details; draft printing never labelled tax invoice |
| Payment | 24–30px due amount; cash/UPI choices, tender/change or reference/verification; allocation list | Pending UPI visually distinct from confirmed; duplicate reference review; no table-release shortcut |
| Approval/refund | Original document links, reason, requester, amount; fresh approver input; execution status | Credentials masked, bound approval, failed refund remains actionable, credit distinct from money returned |
| Bills/reports | Date/business-day filters, status/search, count/clear, sortable table and export action | Right-aligned untruncated money; loading preserves filters; empty versus failed; CSV/PDF pending and retry |
| Menu | English name/portion/price/revision and availability; local override detail | Source ownership visible; locally saved versus published distinct; expired overrides, import errors, archive |
| Settings | Restaurant/staff/tax/printers/day/sync/backup tabs with version/effective time | Unconfigured/test/live states, owner-only mutations, visible validation and audited changes |
| Close | Outstanding work → count cash → variance → approved exceptions → close | Unresolved items expanded; close saved but backup failed shown persistently; no automatic midnight closure |
| Restore | Blocking maintenance dialog: artifact time, compatibility, consequence, fresh approval | Existing writes paused, restore progress/failure, sequence reconciliation hold and reviewed queues |

POS and kitchen details:

```text
POS: [Dine-in / Takeaway][Table]      [Order TEST-001 | Saved v4]
     [Search................]        [UNSENT: item / qty / extras]
     [Categories]                   [SENT: KOT 1 / amendment action]
     [Item][Item][Item]             [Charges / draft total]
     [Item][Item][Item]             [Send KOT] [Preview bill]

KDS: [Connection][Enable/test sound]
     [KOT 001 | Table 2 | 12 min]
     [2 × TEST item | 1 ready / 1 preparing]
     [AMENDMENT: cancel 1 — Acknowledge]
     [Mark preparing] [Mark ready]
```

The operational settings and future workflow variants use existing design components, not bespoke visual themes. Exact client receipt text and hardware widths remain questionnaire items. Dark KDS is optional styling, not a separate business module.

## Shared component contract and verification

Button(default/hover/focus/pressed/disabled/pending), Field(label/id/hint/error), StatusBadge(text/tone), Panel, QuantityControl(bounds/pending), Dialog(title/description/focus/escape/return), TableTile, TicketCard, DataTable(sort/paging/empty/error) and PersistentBanner each follow semantic token recipes. Minimum frequent targets 44px. Use aria-invalid/describedby, aria-current, aria-expanded, aria-busy and live regions appropriately. Do not fade critical text with whole-card opacity. Avoid hover-only content or colour/sound-only status.

Mutation feedback vocabulary: Saving → Saved, Save rejected, Changed by another operator, Disconnected; Queued for printer → Accepted by adapter / Print uncertain / Failed; UPI awaiting verification → Confirmed. These are distinct from fulfilment and must follow authoritative acknowledgements. Local save never implies successful Sanity publication.

P03.6/feature verification must render at 1366×768, 1024px, 768px and 390px; test keyboard only, 200% zoom, focus restoration, reduced motion, long content, all applicable failure states, local font loading and no horizontal page overflow. Record actual screenshots per implemented slice; do not count these textual wireframes or prototype QA as rendered application tests.

## English print wireframes

```text
KOT / KOT AMENDMENT
TEST kitchen · original KOT 001 · order TEST-001
Table / takeaway | time | staff
Qty  Full English item name
     Portion / modifiers / preparation note
Amendment: old quantity → new quantity; reason; actor
```

No selling prices or unnecessary customer contact in kitchen output. Counter output:

```text
DRAFT BILL / INVOICE / DUPLICATE (one correct label)
Approved English restaurant identity and registration if applicable
Original invoice number/date (none consumed for draft)
Table / takeaway reference; required B2B particulars if applicable
Qty  Description                 Amount INR
Discount / explicit charges / taxable bases / tax components
Rounding                         Total
Confirmed allocations / pending payment / remaining balance
```

Reprint preserves original financial snapshot; current settlement annotation, if shown, is separately labelled with its timestamp and never rewrites the invoice. 80mm printer-supported monochrome fonts, wrapping not truncating, aligned totals, clear duplicate/amendment marks. Verify actual printable width/encoding/cut support; web fonts/colours are not thermal requirements. PDFs include filters, generation time, repeated headers, page numbers and reconciled totals; render inspection belongs to implementation.
