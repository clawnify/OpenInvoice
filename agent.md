# OpenInvoice

## Division of labour
- **Let the app compute totals, QR codes, and HTML/PDF rendering.** Never hand-calculate VAT totals or build invoice HTML in prose. Create or update designs via `/api/designs` and read `/api/designs/:id/html` or `/api/designs/:id/pdf`.
- **Keep workspace brand defaults in `/api/brand`.** When the user asks to update their company logo, address, IBAN, or default theme, update `/api/brand` once so all future designs inherit it.

## Procedure
1. Read `GET /api/brand` and `GET /api/designs` to see existing designs and templates.
2. Create a new design via `POST /api/designs` (pick `themeId`: `"swiss-minimal"`, `"mono-dark"`, `"editorial-warm"`, or `"studio-grid"`) or update an existing one via `PATCH /api/designs/:id`.
3. For stateless rendering from another app (such as OpenBooks), call `POST /api/render/html` with the invoice payload and optional `designId` or `themeId`.

## Pages
- `/` — Full 3-pane Invoice Designer studio (`?design=<id>` opens a specific design; `?origin=<slug>&invoice_id=<id>` enables the **Use in OpenBooks** return button).

## API anchors
- `GET /api/designs` / `POST /api/designs` — List or create invoice designs.
- `PATCH /api/designs/:id` — Update invoice fields, line items, or theme settings.
- `GET /api/designs/:id/pdf` — Export print-ready A4/Letter PDF.
- `POST /api/render/html` — Render any invoice payload using a saved design theme.
- `GET /api/brand` / `PUT /api/brand` — Manage workspace brand defaults.
