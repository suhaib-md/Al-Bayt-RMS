# Asset provenance

Seal and favicon: copies from the workspace brand/assets directory. The existing website header uses a text wordmark; the seal is a supplied brand asset, not an image used by Header.tsx.

Fonts: existing Inter (100–900) and Playfair Display (400–900), normal-style WOFF2 subsets copied from the webapp Next.js build cache; font-face declarations preserve original unicode ranges and metrics. No network font request is needed. These are third-party font assets, not newly authored artwork. Source families: https://fonts.google.com/specimen/Inter and https://fonts.google.com/specimen/Playfair+Display. Retain upstream font licence notices when packaging the final RMS distribution.

Dish and hero photography are referenced by Sanity records, not stored as source assets. This package does not include customer data, credentials, downloaded restaurant photographs or map content. Preview layouts use clearly labelled sample menu content.

P03 packaging update (18 September 2026): upstream notices are retained as `fonts/Inter-OFL.txt` and `fonts/Playfair-Display-OFL.txt`, retrieved from the Google Fonts repository (`ofl/inter/OFL.txt` and `ofl/playfairdisplay/OFL.txt`). The build copies these notices into `dist/licenses/`. Existing font binaries are unchanged.
