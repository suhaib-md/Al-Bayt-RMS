# Audit and differences to resolve during RMS adaptation

This is a source-based UI audit. It does not modify the website, perform a complete accessibility certification or infer that the deployed site uses the same build.

## Authoritative differences

| Topic | Older guide or likely assumption | Current source evidence |
| --- | --- | --- |
| Framework | Guide names Next.js 15 | package.json declares Next.js ^16.2.3 |
| Small radius | Guide describes 2 px | Installed Tailwind rounded-sm is 0.25 rem = 4 px |
| All headings normal | Guide states consistent weight 400 | MenuSection category title uses font-bold |
| All cards square or small | Guide omits large radii | About gallery and fallback use rounded-2xl = 16 px |
| Dietary inner dot | Guide gives 10 px for small | Small is 8 px; medium is 10 px |
| Cart item font | Broad guide suggests display font | Cart item names use Inter medium |
| Contextual amber | Guide gives familiar v3 hex | Tailwind v4 theme defines amber-600 in OKLCH |
| Contact split | Looks like intended two columns | Authored comma-separated arbitrary grid requires correction before reuse |
| Order completion | Confirmation says sent | State is set after opening WhatsApp, without confirmation of send or acceptance |

## Measured contrast pairs

Ratios below use opaque sRGB values and the WCAG luminance calculation. They do not account for opacity, font weight, anti-aliasing or imagery. Normal-text AA reference is 4.5:1; large text 3:1. See [W3C](https://www.w3.org/WAI/WCAG22/Techniques/general/G18.html).

| Pair | Ratio | RMS decision |
| --- | --- | --- |
| Midnight on cream | 15.04:1 | Preserve for primary text |
| Midnight on gold | 7.46:1 | Preserve primary CTA |
| Gold on white | 2.29:1 | Keep decorative; use darker amount/text colour |
| Gold on cream | 2.01:1 | Do not use for essential small text |
| Warm gray on white | 2.76:1 | Replace operational metadata with darker semantic token |
| Warm gray on cream | 2.43:1 | Same change required for readable small text |
| Warm gray on midnight | 6.19:1 | Suitable opaque supporting text on dark |
| Terracotta on cream | 4.00:1 | Darken small error text in RMS |
| Sand on white | 1.35:1 | Decorative divider only; control boundaries need stronger treatment where needed |
| Proposed muted on cream | 4.91:1 | Use #706758 |
| Proposed accent text on cream | 5.02:1 | Use #80621F |
| Proposed danger on cream | 5.79:1 | Use #9D4029 |
| Proposed control border on cream | 3.13:1 | Use #938675 for necessary light-surface control boundaries |

## Interaction fixes for the RMS

1. Associate visible labels with form fields, add aria-invalid and linked error descriptions.
2. Apply disabled logic consistently to both nonzero quantity controls. Increase frequent actions from 32 to 44 px targets.
3. Separate decrement-one from remove-line wording and sent-item amendment actions.
4. Add aria-current to navigation and aria-expanded/controls to disclosures. Provide clear focus and Escape behaviour.
5. Replace in-memory-only order success with persisted pending/saved/rejected states. Opening a messaging app is not order acceptance.
6. Provide dedicated loading, empty, error and retry states. Do not display a failed fetch as an empty restaurant menu.
7. Respect reduced motion for both global CSS and JavaScript scrolling.
8. Do not fade critical prices, status text and recovery actions with whole-card opacity.
9. Ensure sticky anchors account for all stacked bars; reserve safe-area and bottom-action space.
10. Prevent unrecognised category data from crashing the ordering list; use a visible fallback category or validated catalogue error.
11. Scope fonts/styles to RMS components; replace the global all-heading display rule where dense panel headers need Inter.
12. Use exact-decimal/server-calculated money from the RMS instead of copying the website's floating-point cart arithmetic.

## Boundaries and omissions

The existing website has no branded modal, toast, PIN keypad, reporting grid, table tile, KDS ticket, refund flow, loading skeleton or persistent offline banner. Designs for these are new proposals in this package. Sanity Studio is third-party UI. The previews use sample content and do not include runtime CMS photography. The full snapshots preserve class expressions and UI copy beyond the curated specimens.
