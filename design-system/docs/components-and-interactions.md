# Component catalogue and interaction specification

All measurements in the “existing” descriptions are extracted or resolved from the webapp. Proposed changes appear in the last section. Exact TypeScript props, source line numbers and class expressions are in [the generated inventory](source-inventory.md).

## 1 Global shell and navigation

### Header

API: `restaurantName: string`. Owns `menuOpen` boolean; reads pathname and language context. Midnight 64 px sticky bar with charcoal bottom border; max-width 1024 px and 16 px side padding. Text wordmark is 18 px display type. Desktop links are 14 px, 24 px apart; active and hover gold. Order CTA has 20/8 px padding and 4 px corners. Below md, a 24 px hamburger in 8 px padding toggles an in-flow dark drawer, 16/20 px padding, 16 px gaps. Selection closes the drawer.

Existing states: active route, hover, mobile closed/open. Current-route match is exact, so category subroutes do not automatically activate `/menu`. No `aria-current`, `aria-expanded`, controlled-region relationship or Escape handler is supplied. Reuse the visual bar; add appropriate navigation semantics in the RMS shell.

### LanguageToggle and LanguageProvider

Toggle has no props; reads context. Gold text and 40 percent gold outline, 12/4 px padding, 4 px radius, 12 px uppercase semibold. Hover gold tint. Provider exposes language, setter and toggle; updates document language and localStorage. State begins English then hydrates stored preference. Website language behaviour is included as evidence only; proposed RMS baseline controls are English.

### AnnouncementBanner

API: `message: string`. Amber-600 full-width band, white 14 px text, 16/8 px padding. Hidden until mounted; absent after session dismissal. The x button has a dismiss label. Changes to message do not reset the shared dismissal key. For the RMS, persistent disconnected/backup alerts must not share a one-time promotional dismissal mechanism.

### Footer

API: `info: RestaurantInfo`. Midnight section, 64 px top margin, 16/40 px padding, 1 column then 3 at md, 32 px gaps. Brand block, contact links, menu links and optional social icons; copyright separator uses charcoal. Body 14 px and metadata 12 px. This marketing footer is not needed in the POS workspace; use a small connection/version status area instead.

### FloatingOrderButton

No props; language context. Fixed bottom 24 px, centred, z30, gold with midnight label, 24/12 px padding, 16 px WhatsApp glyph, shadow-xl. Links to `/order`; no popup state. On narrow RMS screens adapt this concept to a persistent order-summary action that does not cover content or the keyboard.

## 2 Home components

### HeroSection

API: `info: RestaurantInfo`. Uses first optional hero image, restaurant name and tagline. 80 vh minimum-height midnight section with centre-aligned 672 px content, decorative SVG leaves and gold rules. Two links stack until sm. No slider, carousel or timed rotation exists even though the CMS accepts multiple hero images. Absent image leaves the dark background intact. Reuse the typography for login or welcome only, not the POS working area.

### FeaturedDishes

API: `items: MenuItem[]`. Renders nothing for missing or empty items. Cards are white, sand outline, 4 px radius, image 192 px tall and body padding 16 px. Grid is 1/2/3 columns at base/sm/lg, 24 px gaps. Hover gives medium shadow and 30 percent gold outline. Names truncate to one line; descriptions clamp to two. Missing image shows sand and emoji. Dietary marker and gold price align alongside the name. No click action is defined on the card itself; the section's final button links to the menu.

### AboutBlurb

API: optional `content: string`. Absent without content. Midnight 64 px padded section, 672 px centred wrapper, 30 px cream title, gold Arabic-letter ornament, 14 px warm-gray copy, outlined gold link. No special state beyond content presence and link hover.

### OperatingHoursWidget

API: `operatingHours: OperatingHour[]`. White/sand 4 px-radius inline panel, 20/12 px padding, 12 px internal gap and small shadow. Dot 8 px. States: checking (warm gray), open (green dot and green-700 text), closed (terracotta), closed-today suffix. Current time updates each minute. This is not a general transaction-status component; take the labelled-dot pattern, not its schedule logic.

## 3 Menu components

### CategoryNav

API: `categories: MenuCategory[]`. Horizontally scrolling, hidden scrollbar, 8 px gap, 16 px horizontal and 8 px bottom padding. Chips use 16/6 px padding; 12 px uppercase medium type with 0.12 em tracking. Active: gold/midnight and small shadow. Inactive: sand/charcoal; hover `#DDD0B8`. Click scrolls to source section, observer updates active chip, selected chip scrolls into view. These are native buttons without tablist semantics. RMS filtering may reuse the chip appearance but must actually filter items, show counts and expose selected state.

### MenuSection

API: `categoryName`, `categorySlug`, `items`, optional `showRegional=false`. Section ID enables anchors. Scroll margin 64 px. Title 24 px Playfair **bold**, stone-800, 16 px bottom margin and 4 px horizontal padding. Cards form 1/2 columns at md with 12 px gap. This bold/category styling differs from most headings.

### MenuItemCard

API: `item: MenuItem`, optional `showRegional=false`. Horizontal row, 12 px gap/padding and sand outline. Available: white, gold-tinted outline and small shadow on hover. Unavailable: 40 percent sand fill, whole-card opacity 60 percent, warm-gray name/price, image overlay or explicit text badge when no image. Optional thumbnail 80 px square. Body grows and can shrink, price does not shrink. Description max two lines; tags wrap with 4 px gaps. Regional name appears when prop or language requests it. No selection or add-to-order action exists here.

### DietaryDot

API: `isVeg: boolean`, `size: 'sm' | 'md' = 'sm'`. Outer sizes 14/16 px; inner dot 8/10 px; 2 px green-600 or red-600 outline; 4 px outer radius and circular centre. Has title and aria-label. This describes the implementation, not a certification or regulatory determination. In dense RMS use a clear text label when needed; do not reuse dietary colours to mean payment outcomes without separate labels.

### Menu tags

Spicy: terracotta 10 percent fill and terracotta text. Bestseller: gold 15 percent fill and `#8A6B1A` text. Chef's Special: plum 10 percent fill and plum text. New: olive 10 percent fill and olive text. All 12 px medium, 6/2 px padding and square corners. Unknown tag IDs render nothing.

## 4 Ordering controls

### QuantitySelector

API: `quantity`, `onAdd`, `onRemove`, optional `disabled=false`. At zero, only a 32 px gold square plus button is shown; disabled opacity 40 percent and prohibited cursor apply here. Above zero, two 32 px buttons flank a 20 px count with 8 px gaps. Minus is gold outlined, plus solid gold, both 18 px bold. Existing nonzero branch does **not** apply the disabled prop. RMS variant must disable both actions consistently, use 44 px targets and announce which item changes.

### CartPanel

API: `items: CartItem[]`, `onRemove(itemId)`. Empty: cream panel, dashed sand border, 24 px padding, cart emoji, explanatory text. Populated: dark header with 14 px display title and count, white divided list, sand totals row. Row padding 16/12 px, name 14 px Inter 500 and single-line truncation, quantity metadata 12 px, amount 14 px gold 600. Remove x has a dynamic aria-label and terracotta hover. In the current reducer, this callback decrements one unit, despite “Remove item” wording. RMS should label decrement and full removal separately and honour sent-item cancellation rules.

### CustomerDetailsForm

API: controlled `value: CustomerDetails`, `errors: Partial<Record<keyof CustomerDetails,string>>`, `onChange`. Stack gap 16 px, labels 12 px uppercase with charcoal and required asterisks. Input/select/textarea cream fill, sand 1 px border, 16/10 px padding, 14 px text, gold 1 px focus ring, no radius. Error border and message terracotta, message 4 px below. Phone strips nondigits, max 10, numeric input mode. Notes textarea 2 rows and no resize. Pickup options 15/30/45 minutes, 1 hour, or confirm by WhatsApp; default 30 minutes is chosen by page state.

Existing labels have no explicit `htmlFor`/input ID association, errors lack `aria-describedby` and fields lack `aria-invalid`. No form-level native submit contract is supplied. RMS fields must add these and should not require a name/phone for anonymous counter sales.

### WhatsAppButton

API: `onClick`, `disabled`. Full-width green-700 button, green-800 hover, white 12 px uppercase semibold, 0.15 em tracking, 24/14 px padding and 20 px icon. Disabled becomes sand/warm-gray. Disclaimer below is 12 px centred. Action opens an external handoff, not a server-acknowledged order. This provider-specific green CTA is not the generic RMS primary action.

### Order page compositions

Inline ordering rows are separate from MenuItemCard: 64 px thumbnails, 4 px corners, one-line descriptions, 80 percent image opacity and 50 percent unavailable opacity. Summary is a right column on desktop and a later section on mobile. The bottom mobile review bar shows item count and total and scrolls to the form. Loading and empty use plain text, not skeletons. Fetch failure has no dedicated retry view. A missing category reference can fail in subsequent grouping despite the earlier category filter.

Confirmation swaps the full content to a centred 384 px area, 56 px gold-outline check box, 24 px title, 14 px text and restart button. This is set immediately after `window.open`; the RMS must distinguish saving, saved, kitchen sent, payment pending and payment confirmed.

## 5 Existing state coverage

| Pattern | Present | Missing or inconsistent |
| --- | --- | --- |
| Buttons | Default, hover, some disabled states | Shared loading, pressed, explicit keyboard focus, consistent disabled handling |
| Forms | Value, placeholder, focused gold ring, error text | Label associations, described errors, form submission, pending server validation |
| Menu | Available, unavailable, missing image, description clamping | Selection, variant picker, inventory conflict state |
| Cart | Empty, populated, quantity changes | Saved draft, server conflict, reconnect/retry, maximum quantity |
| Navigation | Exact active route, mobile disclosure | Active descendants, expanded state, Escape and focus return |
| Data display | Small hours list, cart totals | Sortable report tables, pagination, operational filters, money reconciliation |
| Feedback | Static loading, handoff confirmation, announcement | Dialogs, toast queue, persistent error banner, offline indicator |

## 6 Rules for RMS adaptations

Use the source components as visual references. Next.js Link/Image, Sanity image builders and the website language provider are dependencies, not portable POS primitives. Reimplement the necessary controls against RMS data and accessibility requirements; do not copy client-side money calculations into authoritative billing logic.

Build semantic Button, Field, StatusBadge, Panel, QuantityControl, Modal, TableTile, TicketCard and DataTable components from the CSS recipes. Specify default, hover, focus-visible, pressed, disabled, loading, success and error states. Parent screens own business state; a successful-looking visual state must only follow an appropriate server acknowledgement.
