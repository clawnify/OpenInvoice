import { renderQrSvg } from "./qr";
import {
  buildSepaQrPayload,
  computeTotals,
  formatMoney,
  type DocType,
  type FontPair,
  type InvoiceDesign,
  type ThemeId,
} from "./types";

const DOC_LABEL: Record<DocType, string> = {
  invoice: "Invoice",
  quote: "Quote",
  credit_note: "Credit Note",
};

interface ThemePalette {
  paperBg: string;
  surfaceBg: string;
  ink: string;
  muted: string;
  faint: string;
  rule: string;
  ruleStrong: string;
  qrFg: string;
  qrBg: string;
  isDark: boolean;
}

const THEME_PALETTES: Record<ThemeId, ThemePalette> = {
  "swiss-minimal": {
    paperBg: "#ffffff",
    surfaceBg: "#fafafa",
    ink: "#111111",
    muted: "#52525b",
    faint: "#a1a1aa",
    rule: "#e4e4e7",
    ruleStrong: "#111111",
    qrFg: "#111111",
    qrBg: "#ffffff",
    isDark: false,
  },
  "mono-dark": {
    paperBg: "#0d0d0f",
    surfaceBg: "#16161a",
    ink: "#f4f4f5",
    muted: "#a1a1aa",
    faint: "#71717a",
    rule: "#232329",
    ruleStrong: "#f4f4f5",
    qrFg: "#f4f4f5",
    qrBg: "#0d0d0f",
    isDark: true,
  },
  "editorial-warm": {
    paperBg: "#fbfaf7",
    surfaceBg: "#f4f1ea",
    ink: "#1c1917",
    muted: "#57534e",
    faint: "#a8a29e",
    rule: "#e7e2d8",
    ruleStrong: "#1c1917",
    qrFg: "#1c1917",
    qrBg: "#fbfaf7",
    isDark: false,
  },
  "studio-grid": {
    paperBg: "#ffffff",
    surfaceBg: "#f8fafc",
    ink: "#0f172a",
    muted: "#475569",
    faint: "#94a3b8",
    rule: "#e2e8f0",
    ruleStrong: "#0f172a",
    qrFg: "#0f172a",
    qrBg: "#ffffff",
    isDark: false,
  },
};

function fontStack(pair: FontPair): { body: string; display: string; mono: string } {
  const mono = `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
  const sans = `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`;
  const serif = `'Newsreader', Georgia, 'Times New Roman', serif`;
  if (pair === "mono") return { body: mono, display: mono, mono };
  if (pair === "serif") return { body: sans, display: serif, mono };
  return { body: sans, display: sans, mono };
}

function escapeHtml(s: string | undefined | null): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function nl2br(s: string | undefined | null): string {
  return escapeHtml(s).replace(/\r?\n/g, "<br/>");
}

function safeColor(hex: string | undefined): string {
  return /^#[0-9a-fA-F]{3,8}$/.test(hex ?? "") ? hex! : "#DF3656";
}

function contrastText(hex: string): string {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean.slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#111111" : "#ffffff";
}

function initials(name: string): string {
  const parts = (name || "CL").trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function renderInvoiceHTML(
  design: InvoiceDesign,
  opts?: { forPreview?: boolean },
): string {
  const palette = THEME_PALETTES[design.themeId] ?? THEME_PALETTES["swiss-minimal"];
  const fonts = fontStack(design.fontPair);
  const accent = safeColor(design.accentColor);
  const totals = computeTotals(design.lines, design.discountCents ?? 0);
  const fmt = (cents: number) => formatMoney(cents, design.currency);
  const docLabel = DOC_LABEL[design.docType] ?? "Invoice";
  const isCompact = design.density === "compact";
  const isSwiss = design.themeId === "swiss-minimal";
  const isMonoDark = design.themeId === "mono-dark";
  const isGrid = design.themeId === "studio-grid";
  const pageDims = design.paperSize === "Letter" ? { w: "215.9mm", h: "279.4mm" } : { w: "210mm", h: "297mm" };

  const qrSvg = design.showQr
    ? renderQrSvg(buildSepaQrPayload(design, totals.totalCents), {
        fg: palette.qrFg,
        bg: palette.qrBg,
        size: isCompact ? 64 : 74,
      })
    : "";

  const sellerMark = design.sellerLogoUrl
    ? `<img src="${escapeHtml(design.sellerLogoUrl)}" alt="${escapeHtml(design.seller.name)}" class="seller-logo-img" />`
    : `<div class="seller-wordmark">${escapeHtml(design.seller.name || "Your Studio")}</div>`;

  const clientMark = design.showClientLogo
    ? design.clientLogoUrl
      ? `<img src="${escapeHtml(design.clientLogoUrl)}" alt="${escapeHtml(design.client.name)}" class="client-badge-img" />`
      : `<div class="client-badge" style="background:${accent};color:${contrastText(accent)};">${escapeHtml(initials(design.client.name || "Client"))}</div>`
    : "";

  const colCount = 3 + (design.showUnitColumn ? 1 : 0) + (design.showTaxColumn ? 1 : 0);

  const lineRows =
    design.lines.length === 0
      ? `<tr><td colspan="${colCount}" class="empty-lines">No line items yet</td></tr>`
      : design.lines
          .map((line) => {
            const sub = Math.round((line.quantity || 0) * (line.unitPriceCents || 0));
            return `<tr>
              <td class="col-desc">
                <div class="line-title">${escapeHtml(line.description || "Untitled item")}</div>
                ${line.detail ? `<div class="line-detail">${escapeHtml(line.detail)}</div>` : ""}
              </td>
              <td class="col-num">${escapeHtml(String(line.quantity ?? 0))}</td>
              ${design.showUnitColumn ? `<td class="col-unit">${escapeHtml(line.unit || "—")}</td>` : ""}
              <td class="col-num">${fmt(line.unitPriceCents || 0)}</td>
              ${design.showTaxColumn ? `<td class="col-num">${escapeHtml(String(line.vatRate ?? 0))}%</td>` : ""}
              <td class="col-num col-amount">${fmt(sub)}</td>
            </tr>`;
          })
          .join("\n");

  const taxRows = totals.taxBreakdown
    .map(
      (t) => `<div class="sum-row">
        <span>VAT (${t.rate}%)</span>
        <span class="mono">${fmt(t.taxCents)}</span>
      </div>`,
    )
    .join("");

  const bodyPadding = isCompact ? "14mm 14mm" : "18mm 16mm";
  const rowPad = isCompact ? "8px 0" : "12px 0";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(docLabel)} ${escapeHtml(design.invoiceNumber)} · ${escapeHtml(design.seller.name)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&display=swap" rel="stylesheet" />
<style>
  @page { size: ${design.paperSize}; margin: 0; }
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: ${opts?.forPreview ? "transparent" : palette.paperBg};
    color: ${palette.ink};
    font-family: ${fonts.body};
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .sheet {
    width: ${pageDims.w};
    min-height: ${pageDims.h};
    margin: 0 auto;
    padding: ${bodyPadding};
    background: ${palette.paperBg};
    color: ${palette.ink};
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    position: relative;
  }
  .mono {
    font-family: ${fonts.mono};
    font-variant-numeric: tabular-nums;
  }
  /* Header */
  .top-header {
    display: flex;
    justify-content: space-between;
    align-items: ${isSwiss ? "center" : "flex-start"};
    padding-bottom: ${isCompact ? "18px" : "24px"};
    border-bottom: 1px solid ${palette.rule};
    ${isSwiss ? "flex-direction: column; gap: 14px; text-align: center;" : ""}
  }
  .top-header-row {
    width: 100%;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .seller-logo-img {
    max-height: 36px;
    max-width: 180px;
    object-fit: contain;
    display: block;
    ${isSwiss ? "margin: 0 auto;" : ""}
  }
  .seller-wordmark {
    font-family: ${fonts.display};
    font-size: ${isSwiss ? "15pt" : "14pt"};
    font-weight: 700;
    letter-spacing: ${isSwiss ? "0.14em" : "-0.02em"};
    text-transform: ${isSwiss ? "uppercase" : "none"};
    color: ${palette.ink};
  }
  .doc-meta-top {
    display: flex;
    align-items: center;
    gap: 10px;
    ${isSwiss ? "width: 100%; justify-content: space-between; font-size: 8.5pt; color: " + palette.muted + ";" : ""}
  }
  .doc-title {
    font-family: ${fonts.display};
    font-size: ${isSwiss ? "8.5pt" : "18pt"};
    font-weight: ${isSwiss ? "600" : "700"};
    letter-spacing: ${isSwiss ? "0.12em" : "-0.02em"};
    text-transform: uppercase;
    color: ${isSwiss ? palette.muted : palette.ink};
    margin: 0;
  }
  .doc-num {
    font-family: ${fonts.mono};
    font-size: 9pt;
    color: ${palette.muted};
  }
  .status-pill {
    display: inline-flex;
    align-items: center;
    padding: 2px 8px;
    border-radius: 4px;
    font-size: 7.5pt;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    background: ${palette.surfaceBg};
    color: ${palette.muted};
    border: 1px solid ${palette.rule};
  }
  .status-pill.paid {
    border-color: ${accent};
    color: ${accent};
  }

  /* Parties */
  .parties {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 28px;
    padding: ${isCompact ? "18px 0" : "24px 0"};
    border-bottom: 1px solid ${palette.rule};
  }
  .party-label {
    font-size: 7.5pt;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: ${palette.faint};
    margin-bottom: 8px;
  }
  .party-head {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 6px;
  }
  .client-badge {
    width: 28px;
    height: 28px;
    border-radius: 6px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 9pt;
    font-weight: 700;
    letter-spacing: 0.02em;
    flex-shrink: 0;
  }
  .client-badge-img {
    width: 28px;
    height: 28px;
    border-radius: 6px;
    object-fit: cover;
    flex-shrink: 0;
  }
  .party-name {
    font-size: 10.5pt;
    font-weight: 600;
    color: ${palette.ink};
  }
  .party-lines {
    font-size: 8.75pt;
    line-height: 1.55;
    color: ${palette.muted};
  }
  .party-ids {
    margin-top: 8px;
    font-size: 8pt;
    color: ${palette.faint};
    font-family: ${fonts.mono};
    line-height: 1.5;
  }

  /* Meta Grid */
  .meta-strip {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 12px;
    padding: ${isCompact ? "12px 0" : "14px 0"};
    border-bottom: 1px solid ${palette.rule};
    ${isGrid ? `background: ${palette.surfaceBg}; padding: 12px 14px; border: 1px solid ${palette.rule}; margin-top: 16px; border-radius: 6px;` : ""}
  }
  .meta-cell .label {
    font-size: 7.5pt;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: ${palette.faint};
    margin-bottom: 3px;
  }
  .meta-cell .val {
    font-size: 9pt;
    font-weight: 500;
    color: ${palette.ink};
    font-family: ${fonts.mono};
    font-variant-numeric: tabular-nums;
  }

  /* Line Items Table */
  .table-wrap {
    margin-top: ${isCompact ? "14px" : "22px"};
  }
  table.lines {
    width: 100%;
    border-collapse: collapse;
    font-size: 9pt;
  }
  table.lines thead th {
    text-align: left;
    font-size: 7.5pt;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: ${palette.faint};
    padding: 0 0 10px 0;
    border-bottom: 1px solid ${palette.rule};
  }
  table.lines thead th.col-num {
    text-align: right;
  }
  table.lines tbody td {
    padding: ${rowPad};
    border-bottom: 1px solid ${palette.rule};
    vertical-align: top;
    color: ${palette.ink};
  }
  .col-desc {
    width: 46%;
    padding-right: 14px !important;
  }
  .line-title {
    font-weight: 500;
    color: ${palette.ink};
  }
  .line-detail {
    font-size: 8pt;
    color: ${palette.muted};
    margin-top: 2px;
    line-height: 1.4;
  }
  .col-unit {
    color: ${palette.muted};
    font-size: 8.5pt;
  }
  .col-num {
    text-align: right;
    font-family: ${fonts.mono};
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .col-amount {
    font-weight: 600;
  }
  .empty-lines {
    text-align: center;
    padding: 28px 0 !important;
    color: ${palette.faint};
  }

  /* Summary */
  .summary-wrap {
    display: flex;
    justify-content: flex-end;
    margin-top: ${isCompact ? "16px" : "22px"};
  }
  .summary-box {
    width: 260px;
  }
  .sum-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    padding: 5px 0;
    font-size: 9pt;
    color: ${palette.muted};
  }
  .sum-total {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin-top: 8px;
    padding-top: 10px;
    border-top: 1.5px solid ${palette.ruleStrong};
    font-size: ${isMonoDark ? "14pt" : "12pt"};
    font-weight: 700;
    color: ${palette.ink};
  }
  .sum-total .amount {
    font-family: ${fonts.mono};
    font-variant-numeric: tabular-nums;
    color: ${isMonoDark ? "#ffffff" : palette.ink};
  }

  /* Footer: QR + Payment + Legal */
  .doc-footer {
    margin-top: 32px;
    padding-top: 18px;
    border-top: 1px solid ${palette.rule};
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 24px;
  }
  .footer-left {
    display: flex;
    align-items: flex-end;
    gap: 14px;
  }
  .qr-box {
    padding: 4px;
    border: 1px solid ${palette.rule};
    border-radius: 6px;
    background: ${palette.qrBg};
    line-height: 0;
    flex-shrink: 0;
  }
  .payment-details {
    font-size: 8pt;
    line-height: 1.55;
    color: ${palette.muted};
  }
  .payment-details .heading {
    font-size: 7.5pt;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: ${palette.faint};
    margin-bottom: 3px;
  }
  .footer-right {
    text-align: right;
    max-width: 260px;
    font-size: 8pt;
    line-height: 1.5;
    color: ${palette.muted};
  }
  .vat-note {
    font-weight: 500;
    color: ${palette.ink};
    margin-bottom: 4px;
  }
  .accent-bar {
    height: 3px;
    width: 36px;
    background: ${accent};
    border-radius: 2px;
    margin-bottom: 10px;
    ${isSwiss ? "margin-left: auto; margin-right: auto;" : ""}
  }
</style>
</head>
<body>
  <div class="sheet">
    <div>
      ${
        isSwiss
          ? `<header class="top-header">
              <div style="width:100%;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;">
                <span class="doc-title" style="text-align:left;">${escapeHtml(docLabel)}</span>
                <div style="text-align:center;">${sellerMark}</div>
                <span class="doc-num" style="text-align:right;">${escapeHtml(design.invoiceNumber)}</span>
              </div>
            </header>`
          : `<header class="top-header">
              <div>
                <div class="accent-bar"></div>
                ${sellerMark}
              </div>
              <div style="text-align:right;">
                <h1 class="doc-title">${escapeHtml(docLabel)}</h1>
                <div class="doc-num" style="margin-top:4px;">${escapeHtml(design.invoiceNumber)}</div>
                <div style="margin-top:6px;">
                  <span class="status-pill ${design.status === "paid" ? "paid" : ""}">${escapeHtml(design.status)}</span>
                </div>
              </div>
            </header>`
      }

      <section class="parties">
        <div>
          <div class="party-label">From</div>
          <div class="party-name">${escapeHtml(design.seller.name || "Your Company")}</div>
          <div class="party-lines">
            ${design.seller.address ? `<div>${nl2br(design.seller.address)}</div>` : ""}
            ${design.seller.email ? `<div>${escapeHtml(design.seller.email)}</div>` : ""}
            ${design.seller.website ? `<div>${escapeHtml(design.seller.website)}</div>` : ""}
          </div>
          ${
            design.seller.vatNumber || design.seller.registrationNumber
              ? `<div class="party-ids">
                  ${design.seller.vatNumber ? `<div>VAT ${escapeHtml(design.seller.vatNumber)}</div>` : ""}
                  ${design.seller.registrationNumber ? `<div>REG ${escapeHtml(design.seller.registrationNumber)}</div>` : ""}
                </div>`
              : ""
          }
        </div>
        <div>
          <div class="party-label">Bill To</div>
          <div class="party-head">
            ${clientMark}
            <div class="party-name">${escapeHtml(design.client.name || "Client Company")}</div>
          </div>
          <div class="party-lines">
            ${design.client.contactName ? `<div>Attn: ${escapeHtml(design.client.contactName)}</div>` : ""}
            ${design.client.address ? `<div>${nl2br(design.client.address)}</div>` : ""}
            ${design.client.email ? `<div>${escapeHtml(design.client.email)}</div>` : ""}
          </div>
          ${
            design.client.vatNumber
              ? `<div class="party-ids"><div>VAT ${escapeHtml(design.client.vatNumber)}</div></div>`
              : ""
          }
        </div>
      </section>

      <section class="meta-strip">
        <div class="meta-cell">
          <div class="label">Invoice No.</div>
          <div class="val">${escapeHtml(design.invoiceNumber || "—")}</div>
        </div>
        <div class="meta-cell">
          <div class="label">Issued</div>
          <div class="val">${escapeHtml(design.issueDate || "—")}</div>
        </div>
        <div class="meta-cell">
          <div class="label">Due Date</div>
          <div class="val">${escapeHtml(design.dueDate || "—")}</div>
        </div>
        <div class="meta-cell">
          <div class="label">Reference</div>
          <div class="val">${escapeHtml(design.payment.reference || "—")}</div>
        </div>
      </section>

      <section class="table-wrap">
        <table class="lines">
          <thead>
            <tr>
              <th class="col-desc">Description</th>
              <th class="col-num">Qty</th>
              ${design.showUnitColumn ? `<th>Unit</th>` : ""}
              <th class="col-num">Rate</th>
              ${design.showTaxColumn ? `<th class="col-num">VAT</th>` : ""}
              <th class="col-num">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${lineRows}
          </tbody>
        </table>
      </section>

      <section class="summary-wrap">
        <div class="summary-box">
          <div class="sum-row">
            <span>Subtotal</span>
            <span class="mono">${fmt(totals.subtotalCents)}</span>
          </div>
          ${
            totals.discountCents > 0
              ? `<div class="sum-row">
                  <span>Discount</span>
                  <span class="mono">-${fmt(totals.discountCents)}</span>
                </div>`
              : ""
          }
          ${taxRows}
          <div class="sum-total">
            <span>Total</span>
            <span class="amount">${fmt(totals.totalCents)}</span>
          </div>
        </div>
      </section>
    </div>

    <footer class="doc-footer">
      <div class="footer-left">
        ${design.showQr ? `<div class="qr-box">${qrSvg}</div>` : ""}
        <div class="payment-details">
          <div class="heading">Payment</div>
          ${design.payment.bankName ? `<div>${escapeHtml(design.payment.bankName)}</div>` : ""}
          ${design.payment.iban ? `<div class="mono">IBAN ${escapeHtml(design.payment.iban)}</div>` : ""}
          ${design.payment.bic ? `<div class="mono">BIC ${escapeHtml(design.payment.bic)}</div>` : ""}
        </div>
      </div>
      <div class="footer-right">
        ${design.vatExemptionNote ? `<div class="vat-note">${escapeHtml(design.vatExemptionNote)}</div>` : ""}
        ${design.notes ? `<div>${nl2br(design.notes)}</div>` : ""}
      </div>
    </footer>
  </div>
</body>
</html>`;
}
