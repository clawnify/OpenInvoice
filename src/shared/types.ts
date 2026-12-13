export type ThemeId = "swiss-minimal" | "mono-dark" | "editorial-warm" | "studio-grid";
export type PaperSize = "A4" | "Letter";
export type FontPair = "sans" | "mono" | "serif";
export type Density = "comfortable" | "compact";
export type DocType = "invoice" | "quote" | "credit_note";
export type InvoiceStatus = "draft" | "issued" | "sent" | "paid" | "overdue";

export interface PartyInfo {
  name: string;
  contactName?: string;
  address: string;
  email: string;
  website?: string;
  vatNumber?: string;
  registrationNumber?: string;
}

export interface InvoiceLine {
  id: string;
  description: string;
  detail?: string;
  quantity: number;
  unit: string;
  unitPriceCents: number;
  vatRate: number; // percentage e.g. 21, 9, 0
}

export interface PaymentInfo {
  iban: string;
  bic: string;
  bankName: string;
  reference: string;
  qrPayload: string; // if empty, auto-builds SEPA EPC QR or payment ref
}

export interface InvoiceDesign {
  id: string;
  title: string;
  isTemplate: boolean;
  themeId: ThemeId;
  paperSize: PaperSize;
  accentColor: string;
  fontPair: FontPair;
  density: Density;
  showQr: boolean;
  showClientLogo: boolean;
  showTaxColumn: boolean;
  showUnitColumn: boolean;
  docType: DocType;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  status: InvoiceStatus;
  discountCents?: number;
  seller: PartyInfo;
  client: PartyInfo;
  lines: InvoiceLine[];
  payment: PaymentInfo;
  notes: string;
  vatExemptionNote: string;
  sellerLogoUrl?: string | null;
  clientLogoUrl?: string | null;
  sourceAppSlug?: string | null;
  sourceInvoiceId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface BrandProfile {
  name: string;
  tagline: string;
  address: string;
  email: string;
  website: string;
  vatNumber: string;
  registrationNumber: string;
  iban: string;
  bic: string;
  bankName: string;
  logoKey: string | null;
  logoUrl?: string | null;
  defaultThemeId: ThemeId;
  defaultAccent: string;
  defaultCurrency: string;
  defaultPaymentTerms: string;
}

export interface ComputedTotals {
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  taxBreakdown: Array<{ rate: number; baseCents: number; taxCents: number }>;
}

export function computeTotals(lines: InvoiceLine[], discountCents = 0): ComputedTotals {
  let subtotalCents = 0;
  let taxCents = 0;
  const byRate = new Map<number, { baseCents: number; taxCents: number }>();

  for (const line of lines) {
    const lineSub = Math.round((line.quantity || 0) * (line.unitPriceCents || 0));
    const rate = Number.isFinite(line.vatRate) ? line.vatRate : 0;
    const lineTax = Math.round((lineSub * rate) / 100);
    subtotalCents += lineSub;
    taxCents += lineTax;
    const prev = byRate.get(rate) ?? { baseCents: 0, taxCents: 0 };
    prev.baseCents += lineSub;
    prev.taxCents += lineTax;
    byRate.set(rate, prev);
  }

  const taxBreakdown = Array.from(byRate.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([rate, v]) => ({ rate, baseCents: v.baseCents, taxCents: v.taxCents }));

  const safeDiscount = Math.max(0, Math.round(discountCents || 0));

  return {
    subtotalCents,
    discountCents: safeDiscount,
    taxCents,
    totalCents: Math.max(0, subtotalCents - safeDiscount + taxCents),
    taxBreakdown,
  };
}

export function formatMoney(cents: number, currency = "EUR"): string {
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "EUR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function buildSepaQrPayload(design: InvoiceDesign, totalCents: number): string {
  if (design.payment.qrPayload?.trim()) return design.payment.qrPayload.trim();
  const iban = (design.payment.iban || "").replace(/\s+/g, "");
  if (!iban) {
    return `INVOICE:${design.invoiceNumber}|AMOUNT:${(totalCents / 100).toFixed(2)} ${design.currency}`;
  }
  const amount = Math.max(0, totalCents / 100).toFixed(2);
  // EPC069-12 SEPA Credit Transfer QR standard
  return [
    "BCD",
    "002",
    "1",
    "SCT",
    design.payment.bic || "",
    (design.seller.name || "").slice(0, 70),
    iban,
    `${design.currency || "EUR"}${amount}`,
    "",
    design.payment.reference || design.invoiceNumber || "",
    "",
  ].join("\n");
}

/**
 * Compute the next sequential invoice number from existing numbers, preserving
 * prefix and zero-padding (e.g. "INV-2026-0018" -> "INV-2026-0019").
 */
export function nextInvoiceNumber(existingNumbers: string[], year = new Date().getFullYear()): string {
  let bestPrefix = `INV-${year}-`;
  let bestNum = 0;
  let bestWidth = 4;

  for (const raw of existingNumbers) {
    const trimmed = (raw || "").trim();
    const match = trimmed.match(/^(.*?)(\d+)$/);
    if (!match) continue;
    const [, prefix, digits] = match;
    const num = parseInt(digits, 10);
    if (!Number.isFinite(num)) continue;
    if (num > bestNum) {
      bestNum = num;
      bestPrefix = prefix;
      bestWidth = Math.max(digits.length, 4);
    }
  }

  return `${bestPrefix}${String(bestNum + 1).padStart(bestWidth, "0")}`;
}
