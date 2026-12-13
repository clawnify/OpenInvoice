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
