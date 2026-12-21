<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./readme-banner-dark.png" />
    <img src="./readme-banner.png" alt="OpenInvoice — editorial light and dark invoice designer with SEPA QR codes and PDF export" width="100%" />
  </picture>
</p>

# OpenInvoice

A standalone, agent-friendly **invoice designer** with studio-grade light and dark themes, custom seller and client marks, scannable SEPA payment QR codes, and crisp A4/Letter PDF export.

[![Deploy with Clawnify](https://app.clawnify.com/deploy-button.svg)](https://app.clawnify.com/deploy?repo=clawnify/OpenInvoice)

## What it does

- **4 editorial themes** — *Swiss Minimal* (crisp white paper, centered brand mark, hairline rules, client logo badge, SEPA QR), *Monospace Dark* (obsidian paper, tabular monospace figures, bold total), *Editorial Warm*, and *Studio Grid*.
- **Live A4 / Letter studio** — pixel-identical HTML/CSS print surface with real light and dark studio modes, instant editing for details, parties, line items, discounts, VAT rates, and notes.
- **Scannable SEPA EPC QR codes** — zero-dependency SVG QR generator that builds an EPC069-12 transfer code from your IBAN, BIC, currency, and total (or any custom payment URL).
- **Workspace brand kit** — store your company logo, VAT/registration numbers, and bank details once; every new invoice inherits them, and exported PDFs/HTML inline logos automatically.
- **Composable with OpenBooks** — declares `app.provides: ["invoice-design"]` so accounting apps in the same workspace can open an invoice in OpenInvoice, customize its design, and render PDFs/previews through it.

## Stack

- **Frontend:** React 19, Vite, Tailwind CSS
- **API:** Hono with OpenAPI discovery (`/api/openapi.json`, `/llms.txt`)
- **Database & storage:** SQLite + object storage for uploaded logos
- **PDF export:** HTML-to-PDF rendering with `print-color-adjust: exact`

<!-- clawnify:access:start -->
## Sign-in and access

On [Clawnify](https://clawnify.com), sign-in, access and roles are run by the platform, not written into this app: they are the code where one mistake exposes your data.

- **One sign-in for every app.** Your team signs in to Clawnify once. This app has no login page, password reset or user table of its own.
- **Private by default.** Only your workspace's members and agents can open it. Every other request is refused before it reaches the app's code. Owners can require two-factor sign-in.
- **People and roles.** Each request carries the verified person (`user(c)` from `@clawnify/app`), and `members(env)` (0.4.20 and later) lists the workspace with names, photos and roles. `hasRole(c, "admin")` keeps an action to admins on Team plans and above.
- **Public only where declared.** As shipped, every path is private. To open one to anyone, such as a form or a webhook, list it under `api.public_routes` in `clawnify.json`.

Running this app outside Clawnify? There is no sign-in in the code, so put your own in front of it. [How access works](https://docs.clawnify.com/concepts/apps/#who-can-open-your-app)
<!-- clawnify:access:end -->
