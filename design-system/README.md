# Al Bayt UI design system

This package extracts the existing webapp's visual system and supplies proposed RMS adaptations. The webapp repository is unchanged. Start with **[the visual reference](visual-reference.html)**, which works locally with bundled fonts and sample data.

## Package map

| File or directory | Purpose |
| --- | --- |
| `visual-reference.html` | Interactive foundations, components, website layout reconstructions and proposed RMS screens |
| `docs/visual-spec.md` | Exact website colours, typography, spacing, responsive layouts, imagery and motion |
| `docs/components-and-interactions.md` | Every existing component, its API, visual states, behaviour and reuse boundary |
| `docs/rms-ui-handoff.md` | Proposed operational screen layouts, states, accessibility and responsive rules |
| `docs/audit-and-differences.md` | Code versus old guide differences and fixes to make when adapting styles |
| `docs/source-inventory.md` | Generated source-level class expressions, props, events and accessibility attributes |
| `tokens/brand.css` | Framework-independent website brand variables |
| `tokens/tailwind-theme.css` | Tailwind v4 `@theme` block with the exact brand palette |
| `tokens/rms.css` | Proposed semantic RMS tokens, controls, panels, statuses, tables and focus styles |
| `tokens/tokens.json` | Machine-readable brand values, installed Tailwind defaults and proposed RMS tokens |
| `assets/` | Copied brand seal, favicon and existing self-hosted font subsets |
| `reference/webapp/` | Read-only reference snapshot of 42 UI and supporting source files, excluding secrets |
| `reference/component-inventory.json` | AST-extracted props, classes, events and element inventory for 27 TSX files |
| `reference/utility-inventory.json` | 314 unique literal utility tokens found inside JSX class expressions |
| `reference/source-manifest.json` | Original file paths and SHA-256 hashes for source verification |
| `reference/contrast.json` | Calculated opaque-colour contrast pairs; not a whole-page accessibility certification |
| `qa/` | Preview screenshots and verification results |

## Evidence labels

- **Extracted**: exists in the current webapp source. Exact copies are in `reference/webapp/`.
- **Resolved**: utility values read from the installed Tailwind theme, assuming the default 16 px root size.
- **Proposed RMS**: new patterns for staff workflows; they are not claims about the existing website.
- **Reconstruction**: source-informed illustration with sample content, not a screenshot of the deployed website or an approved production screen.

The SRS remains the authority for business behaviour. This design package does not implement orders, payments, authentication or printing. Prototype interactions only alter temporary browser state.

## Use in the RMS

For ordinary CSS, load `assets/fonts/fonts.css`, then `tokens/brand.css`, then `tokens/rms.css`. Keep their relative asset paths intact. For Tailwind v4, import Tailwind first, then `tokens/tailwind-theme.css` and the scoped RMS component CSS. Use the semantic RMS classes on an `.ab-rms` root.

Keep the original nine brand colours. Use the proposed darker semantic colours for small operational text, and 44 px controls for frequent staff actions. All RMS controls and print content are English. The webapp language selector is documented for completeness, not carried into the RMS baseline.

Open `visual-reference.html` directly, or serve this directory using a local static server. No package installation, CMS credential, Google Fonts request or app backend is required for the reference.

## Refreshing the extraction

`tools/extract.mjs` reads the sibling webapp and its existing Next.js font cache without building or writing to it. Run with Node from any working directory. It refreshes extracted tokens, snapshots and inventories; it does not overwrite the authored handoff documents or RMS stylesheet. AST inventories cover literal classes within JSX; strings composed in helpers must be checked in the source snapshots.
