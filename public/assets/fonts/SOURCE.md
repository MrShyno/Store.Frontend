# Self-hosted fonts

These are the **en-num** (Latin-digit) builds of the two families the «کاربن»
design system uses (`FRONTEND_DESIGN_SYSTEM.md` §4.1, plan §24.6e) — the face
must never remap digits, because Persian digits come from the localization
pipeline only.

| Directory | Family | Weights | Formats |
|---|---|---|---|
| `iran-yekan/` | IRAN Yekan (`--app-font-primary`) | 400, 500, 700 | `woff2`, `woff` |
| `estedad/` | Estedad (`--app-font-secondary`) | 400, 500, 700 | `woff2`, `woff` |

They are declared in `src/styles/base.css` under `@layer app.base` and are the
only font sources the app loads.

## Provenance

The files were relocated here verbatim in Phase 5 step 16 from the vendored
admin template bundle (`vendor/fonts/farsi-fonts-en-num/`), which is deleted. The
`fa-num` variants were not moved: nothing may remap digits in this app.

No licence or attribution file was shipped with the template bundle, so none
could be carried over. If the fonts are redistributed, add the upstream family
licence next to the files before publishing.
