# Webapp visual specification

Source snapshot: 16 September 2026. Authority: current code in `albayt/src`, followed by installed Tailwind defaults. The older Word style guide and brand presentation provide supporting brand intent but contain several implementation discrepancies. This is a source audit, not a claim that a currently deployed build exactly matches the checkout.

## 1 Visual identity

Warm cream page backgrounds, midnight navy framing, gold actions, earthy accents and editorial serif headings define the app. Most functional containers have square corners and thin sand borders. The brand is expressed through typography and restrained colour rather than elaborate animation.

The web header uses the restaurant name as a text wordmark, not the circular seal. Hero and story sections use gold rules, dots, a decorative Arabic letter and banana-leaf SVG line art. Preserve these as branding; use them sparingly around high-density staff workflows. English-only operational printing remains a separate SRS constraint.

### Core colours

| Token | Exact value | Current roles |
| --- | --- | --- |
| `--color-midnight` | `#1A1A2E` | Header, footer, hero, cart header; main foreground |
| `--color-gold` | `#C9A84C` | Primary buttons, active categories, prices, ornaments |
| `--color-cream` | `#F5F0E8` | Body background, inputs, light text on dark |
| `--color-terracotta` | `#B85C38` | Eyebrows, closed status, errors, spicy badge |
| `--color-olive` | `#5C6B4F` | New-item badge |
| `--color-sand` | `#E8DCC8` | Dividers, card outlines, placeholder images, muted fills |
| `--color-charcoal` | `#2D2D3A` | Body text and dark-surface outlines |
| `--color-warm-gray` | `#A39B8B` | Secondary copy, inactive navigation, metadata |
| `--color-deep-plum` | `#3D2C3E` | Chef's Special badge |

Exact source: `src/app/globals.css`, `@theme` block. `:root --background` and `--foreground` repeat cream and midnight. White card surfaces are Tailwind white, not a separately declared brand token.

### Existing contextual values

| Value | Source use |
| --- | --- |
| `#B8943C` | Gold button hover; inline arbitrary class repeated across components |
| `#DDD0B8` | Inactive category hover |
| `#8A6B1A` | Dark-gold Bestseller badge text |
| `green-700`, `green-800` | WhatsApp action normal and hover |
| `green-500`, `green-700` | Open-hours dot and text |
| `green-600`, `red-600` | Existing dietary markers |
| `amber-600` | Announcement background |
| `amber-700` | Category-page back link |
| `stone-100/400/500/600/800`, `amber-50` | Isolated gallery, empty and loading states, category title |

The installed Tailwind palette uses OKLCH values. Do not replace these names with remembered Tailwind v3 hex values. Exact installed values are in `tokens/tokens.json` and `reference/tailwind-theme.css`.

### Transparency recipes

- Hero image opacity 30 percent, covered by midnight 50 to 80 percent vertical gradient.
- Hero leaf motifs use gold at 13 percent element opacity and 7 percent fill opacity inside their SVG.
- Active and decorative backgrounds include gold at 10, 15 or 20 percent; gold borders range from 30 to 60 percent.
- Menu unavailable card: sand at 40 percent plus whole-card opacity 60 percent. Order unavailable row: sand at 30 percent plus whole-row opacity 50 percent.
- Image unavailable overlay: white at 60 percent. Order thumbnail opacity: 80 percent.
- Placeholder text: warm gray at 60 percent; cart remove icon: 50 percent; footer copyright: 50 percent.

Opacity-modified colours depend on the surface beneath them. They are recipes, not new opaque colours. Whole-element opacity also fades the text and must not be used for critical RMS values.

## 2 Typography

The source imports Inter and Playfair Display with `next/font/google`, Latin subset and `display: swap`, exposing `--font-sans` and `--font-display` on the HTML element. Cached font-face files include language subsets and fallback metric adjustments. The preview uses copies of these local WOFF2 assets.

| Family | Role | Declared fallback | Cached variable range |
| --- | --- | --- | --- |
| Inter | Body, navigation, controls, amounts | ui-sans-serif, system-ui, sans-serif | Normal style, weights 100–900 |
| Playfair Display | Brand and headings | ui-serif, Georgia, serif | Normal style, weights 400–900 |

Global h1, h2 and h3 use the display family. Most headings explicitly set weight 400; `MenuSection` is a weight-700 exception. Cart item names are Inter 500. Neither a new icon font nor an animation font exists.

### Resolved size scale

| Utility | Font size | Default line height |
| --- | --- | --- |
| `text-xs` | 12 px | 16 px |
| `text-sm` | 14 px | 20 px |
| `text-base` | 16 px | 24 px |
| `text-lg` | 18 px | 28 px |
| `text-xl` | 20 px | 28 px |
| `text-2xl` | 24 px | 32 px |
| `text-3xl` | 30 px | 36 px |
| `text-4xl` | 36 px | 40 px |
| `text-5xl` | 48 px | 48 px |
| `text-7xl` | 72 px | 72 px |

These are used values at a 16 px root, not fixed user-agent guarantees. `leading-tight` overrides to 1.25; `leading-relaxed` to 1.625; About body uses `leading-8` = 32 px. The source's `text-2xl` emoji is decorative content, not an icon-system size contract.

### Role styles

| Role | Specification |
| --- | --- |
| Header wordmark | Playfair, 18 px, normal, cream, uppercase, 0.2 em tracking |
| Footer wordmark | Playfair, 20 px, cream, uppercase, 0.2 em tracking |
| Hero title | Playfair, 48 px below md and 72 px at md, normal, cream, uppercase, 0.15 em tracking, large drop shadow |
| Hero eyebrow | Inter, 12 px, weight 300, gold, uppercase, 0.5 em tracking |
| Hero tagline | Inter, 12 px then 14 px at md, weight 300, gold, uppercase, 0.3 em tracking |
| Section title | Playfair, 30 px, normal; 24 px on menu section with weight 700 |
| About and Contact title | Playfair, 36 px, normal, midnight |
| Order title | Playfair, 30 px, normal, midnight |
| Eyebrow | Inter, 12 px, terracotta, uppercase, 0.4 em tracking |
| Dish name | Playfair, 14 px, normal, 1.25 line height |
| Price | Inter, 14 px, weight 600, gold; cart total 16 px and weight 700 |
| Desktop navigation | Inter, 14 px, 0.025 em tracking; mobile 16 px |
| Primary button | Inter, 12 px, weight 600, uppercase, 0.15 em tracking |
| Input label | Inter, 12 px, weight 500, charcoal, uppercase, 0.05 em tracking |
| Badge | Inter, 12 px, weight 500; no explicit extra tracking |

Avoid extending 0.3–0.5 em tracking to long operational labels. Proposed RMS table cells, form values and monetary amounts use Inter with ordinary tracking and tabular numerals.

## 3 Spacing and geometry

The base spacing is 0.25 rem = 4 px. Used half-steps include 0.5 = 2 px, 1.5 = 6 px, 2.5 = 10 px and 3.5 = 14 px. Frequently used values: 4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 40, 48, 56 and 64 px. Source inventories preserve every utility occurrence and arbitrary value.

| Pattern | Exact size |
| --- | --- |
| Standard wide wrapper | `max-w-5xl` = 1024 px; centred; 16 px horizontal padding |
| Menu and About wrapper | `max-w-3xl` = 768 px |
| Hero and story content | `max-w-2xl` = 672 px |
| Sent-state copy wrapper | `max-w-sm` = 384 px |
| Header | 64 px high, horizontal padding 16 px |
| Featured section | 56 px vertical padding; 24 px grid gap |
| Story section | 64 px vertical padding |
| Inner About and Contact sections | 48 px vertical padding |
| Order section | 32 px top padding; 112 px bottom below lg |
| Card interiors | Common 12, 16, 20 or 24 px |
| Footer | 64 px top margin; 40 px inner vertical padding; 32 px grid gaps |
| Cart rows | 16 px horizontal and 12 px vertical padding |
| Inputs | 16 px horizontal and 10 px vertical padding; 1 px border |
| Quantity buttons | 32 by 32 px; count slot 20 px; gap 8 px |

### Borders and corners

- Most cards, buttons and fields are square: no explicit radius.
- `rounded-sm` is **4 px** in the installed Tailwind v4 theme; used on featured cards, nav CTA, hours widget, dietary markers and order rows.
- `rounded-2xl` is **16 px**; appears in the About gallery and its setup placeholder.
- `rounded-full` makes dots circular.
- Standard border 1 px; dietary outer border 2 px. Empty cart and setup placeholders use dashed borders.
- Dividers use sand on light surfaces and charcoal on dark surfaces.

### Elevation

| Token | Installed value | Current use |
| --- | --- | --- |
| shadow-sm | `0 1px 3px 0 rgb(0 0 0 / .1), 0 1px 2px -1px rgb(0 0 0 / .1)` | Hours, category active, menu hover, map |
| shadow-md | `0 4px 6px -1px rgb(0 0 0 / .1), 0 2px 4px -2px rgb(0 0 0 / .1)` | Featured-card hover |
| shadow-lg | `0 10px 15px -3px rgb(0 0 0 / .1), 0 4px 6px -4px rgb(0 0 0 / .1)` | Hero CTA, mobile cart bar |
| shadow-xl | `0 20px 25px -5px rgb(0 0 0 / .1), 0 8px 10px -6px rgb(0 0 0 / .1)` | Floating order action |

There is no global modal elevation, dark-mode system, tooltip system or toast system in the webapp.

## 4 Breakpoints and layering

| Breakpoint | Minimum width | Existing changes |
| --- | --- | --- |
| Base | 0 | Single-column featured/menu/order; mobile header |
| sm | 640 px | Featured grid to 2 columns; hero actions to row; gallery to 3 columns |
| md | 768 px | Desktop header; menu to 2 columns; footer to 3; hero title 72 px |
| lg | 1024 px | Featured grid to 3 columns; order becomes menu plus 340 px summary; mobile cart bar hidden |
| xl | 1280 px | Default available; not a principal authored layout threshold |
| 2xl | 1536 px | Default available; not a principal authored layout threshold |

Header: sticky top 0, z40. Menu category strip: sticky top 64 px, z30, cream at 95 percent, small backdrop blur, 12 px vertical padding. Floating order CTA: fixed bottom 24 px, horizontally centred, z30. Mobile cart: fixed bottom 0, z50. Hero content: z10.

Category content uses scroll margin 64 px, whereas the fixed header plus category strip occupies more than 64 px. Verify anchor visibility when reusing. The order summary scroll target uses 96 px scroll margin. At lg the summary sticks 80 px from top, with max-height `calc(100vh - 5.5rem)` and vertical overflow auto.

## 5 Website route layouts

### Home

Shared optional announcement, header, flexible main, footer. Hero minimum height 80 vh; optional first Sanity hero image. Centred copy and two CTAs. Hours widget below uses 24 px vertical padding. Featured dishes: 1/2/3-column grid; absent entirely when empty. Story block: dark, centred, absent without content. Optional map: 256 px tall below md and 320 px at md. Footer follows with its 64 px margin.

### Menu

Sticky category strip, narrow 768 px wrapper, 32 px top padding and 40 px section spacing. Categories without items are omitted. Each category has a title and 1/2-column card grid with 12 px gaps. Fixed takeaway action sits above the viewport bottom; page reserves 96 px bottom padding. The `table` URL parameter is read but not displayed or connected to ordering.

### Category menu

768 px wrapper, 24 px top spacing, amber back link, same MenuSection and floating action. Missing category calls the framework not-found response; no custom branded not-found component is authored.

### Order

1024 px wrapper and header block. Below 1024 px: one column, cart/form later in document, fixed bottom review bar once items exist. At 1024 px: `1fr 340px`, 32 px gap; right summary sticks and scrolls if tall. Menu thumbnails are 64 px; one-line description truncation. Form and WhatsApp action appear only with a nonempty cart. After opening WhatsApp, the source swaps to its confirmation screen; this does not establish restaurant acceptance.

### About

768 px width, 48 px vertical padding, 32 px vertical gaps. Eyebrow, 36 px title, tagline. Sanity Portable Text uses the typography plugin, charcoal body, 32 px line height and gold links. Square gallery cells in 2/3 columns, 12 px gap and 16 px radius. White bordered menu-link panel at the end.

### Contact

1024 px wrapper, 48 px vertical padding, 24 px gaps. White contact panel and sand-tinted hours panel use 24 px padding. Today row has gold at 20 percent. Map is 420 px tall. The authored `md:grid-cols-[1.1fr,0.9fr]` uses a comma, which is not a valid track separator in standard `grid-template-columns`; treat a 1.1fr/0.9fr split as intended, not verified rendering. Use a space or Tailwind underscore for RMS layouts.

### Studio

An embedded `NextStudio` loaded client-side. Its internal controls come from Sanity, not the custom restaurant design system. Do not present Sanity's editor UI as an Al Bayt RMS component library.

## 6 Images icons and brand assets

| Context | Container | Requested source | Treatment |
| --- | --- | --- | --- |
| Hero | Full cover, minimum 80 vh | 1200 by 800 | Cover, 30 percent opacity; 20 by 14 blurred preview |
| Featured dish | 192 px tall | 400 by 280 | Cover; sand plus plate emoji if missing |
| Menu item | 80 by 80 | 160 by 160 | Cover, lazy; optional unavailable overlay |
| Order item | 64 by 64 | 128 by 128 | Cover, lazy, opacity 80 percent |
| About gallery | Square grid cell | 400 by 400 | Cover; first eager and others lazy |

Images are generated from Sanity asset references, not shipped in the checked-in UI. No approved restaurant photographs are included in this handoff. The reference preview uses sample text and plain image placeholders. Existing inline SVGs provide hamburger, close, telephone, WhatsApp, Instagram, Facebook and leaf motifs. Plus, minus, arrows, check mark and emoji are text glyphs. There is no installed shared icon library.

The supplied seal SVG uses a 512 px canvas, 200-unit viewBox, midnight square, gold double circle and gold AB letter paths. Brand presentation guidance states clear space of one A cap-height and minimum wordmark width 120 px digital or 30 mm print. This is brand guidance, not a hardcoded web component rule. Receipt output should use the approved English text identity and printer-tested monochrome assets.

## 7 Motion and persistence

Transitions resolve to 150 ms with cubic-bezier(0.4, 0, 0.2, 1). `transition-colors` is common; `transition-all` appears on cards and category buttons; form inputs use the broader `transition`. There are no authored keyframe entrance animations or skeleton loaders.

Global smooth scrolling and `scrollIntoView({behavior: 'smooth'})` drive category navigation. IntersectionObserver marks categories active within a band defined by `rootMargin: '-30% 0px -60% 0px'`. Active category buttons scroll horizontally into view. The strip hides its scrollbar.

Mobile header opens instantly and closes on selected navigation links. Announcement dismissal uses `sessionStorage` key `announcement_dismissed`. Language preference uses `localStorage` key `language`, with English initial render and stored-language update after mount. Cart is React reducer state, not persistent storage. Hours refresh every 60 seconds. RMS persistence must follow the SRS server acknowledgements rather than copy the cart's in-memory lifecycle.

## 8 Source coverage

Exact source copies, class expressions, component props, event handlers and utility occurrences accompany this document. The source snapshot includes UI helpers, translations and types needed to interpret the screens. `source-manifest.json` records hashes; no credentials, environment files or customer records are included. Proposed RMS styles have distinct names and are not written into these extracted copies.
