import { get, query, run } from "./db";
import { logoUrlForKey } from "./uploads";
import { createStarterDesign } from "../shared/presets";
import { nextInvoiceNumber, type BrandProfile, type InvoiceDesign, type PartyInfo } from "../shared/types";

interface DesignRow {
  id: string;
  org_id: string;
  title: string;
  is_template: number;
  theme_id: string;
  paper_size: string;
  accent_color: string;
  font_pair: string;
  density: string;
  show_qr: number;
  show_client_logo: number;
  show_tax_column: number;
  show_unit_column: number;
  doc_type: string;
  invoice_number: string;
  issue_date: string;
  due_date: string;
  currency: string;
  status: string;
  discount_cents: number;
  seller_json: string;
  client_json: string;
  lines_json: string;
  payment_json: string;
  notes: string;
  vat_exemption_note: string;
  seller_logo_key: string | null;
  client_logo_key: string | null;
  source_app_slug: string | null;
  source_invoice_id: string | null;
  created_at: string;
  updated_at: string;
}

interface BrandRow {
  id: string;
  org_id: string;
  name: string;
  tagline: string;
  address: string;
  email: string;
  website: string;
  vat_number: string;
  registration_number: string;
  iban: string;
  bic: string;
  bank_name: string;
  logo_key: string | null;
  default_theme_id: string;
  default_accent: string;
  default_currency: string;
  default_payment_terms: string;
}

function safeJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function rowToDesign(r: DesignRow): InvoiceDesign {
  return {
    id: r.id,
    title: r.title,
    isTemplate: r.is_template === 1,
    themeId: (r.theme_id || "swiss-minimal") as InvoiceDesign["themeId"],
    paperSize: (r.paper_size || "A4") as InvoiceDesign["paperSize"],
    accentColor: r.accent_color || "#DF3656",
    fontPair: (r.font_pair || "sans") as InvoiceDesign["fontPair"],
    density: (r.density || "comfortable") as InvoiceDesign["density"],
    showQr: r.show_qr === 1,
    showClientLogo: r.show_client_logo === 1,
    showTaxColumn: r.show_tax_column === 1,
    showUnitColumn: r.show_unit_column === 1,
    docType: (r.doc_type || "invoice") as InvoiceDesign["docType"],
    invoiceNumber: r.invoice_number,
    issueDate: r.issue_date,
    dueDate: r.due_date,
    currency: r.currency || "EUR",
    status: (r.status || "draft") as InvoiceDesign["status"],
    discountCents: r.discount_cents ?? 0,
    seller: safeJson(r.seller_json, { name: "", address: "", email: "" }),
    client: safeJson(r.client_json, { name: "", address: "", email: "" }),
    lines: safeJson(r.lines_json, []),
    payment: safeJson(r.payment_json, { iban: "", bic: "", bankName: "", reference: "", qrPayload: "" }),
    notes: r.notes ?? "",
    vatExemptionNote: r.vat_exemption_note ?? "",
    sellerLogoUrl: logoUrlForKey(r.seller_logo_key),
    clientLogoUrl: logoUrlForKey(r.client_logo_key),
    sourceAppSlug: r.source_app_slug,
    sourceInvoiceId: r.source_invoice_id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function ensureSeeded(orgId: string): Promise<void> {
  const existing = await get<{ n: number }>(
    `SELECT COUNT(*) AS n FROM invoice_designs WHERE org_id = ?`,
    [orgId],
  );
  if ((existing?.n ?? 0) > 0) return;

  const swissTemplate = createStarterDesign("swiss-minimal", {
    title: "Swiss Minimal Template",
    isTemplate: true,
  });
  const monoTemplate = createStarterDesign("mono-dark", {
    title: "Monospace Dark Template",
    isTemplate: true,
  });
  const sampleInvoice = createStarterDesign("swiss-minimal", {
    title: "Skroll Studio — Storyboard Design",
    isTemplate: false,
  });
  await insertDesign(orgId, swissTemplate);
  await insertDesign(orgId, monoTemplate);
  await insertDesign(orgId, sampleInvoice);
}

export async function getNextInvoiceNumberForOrg(orgId: string): Promise<string> {
  const rows = await query<{ invoice_number: string }>(
    `SELECT invoice_number FROM invoice_designs WHERE org_id = ? AND is_template = 0`,
    [orgId],
  );
  return nextInvoiceNumber(rows.map((r) => r.invoice_number));
}

export async function listRecentClients(orgId: string): Promise<PartyInfo[]> {
  const rows = await query<{ client_json: string }>(
    `SELECT client_json FROM invoice_designs WHERE org_id = ? ORDER BY updated_at DESC LIMIT 50`,
    [orgId],
  );
  const seen = new Set<string>();
  const clients: PartyInfo[] = [];
  for (const r of rows) {
    const c = safeJson<PartyInfo>(r.client_json, { name: "", address: "", email: "" });
    const key = (c.name || "").trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    clients.push(c);
  }
  return clients;
}

export async function listDesigns(orgId: string): Promise<InvoiceDesign[]> {
  await ensureSeeded(orgId);
  const rows = await query<DesignRow>(
    `SELECT * FROM invoice_designs WHERE org_id = ? ORDER BY updated_at DESC, created_at DESC LIMIT 100`,
    [orgId],
  );
  return rows.map(rowToDesign);
}

export async function getDesign(orgId: string, id: string): Promise<InvoiceDesign | null> {
  const row = await get<DesignRow>(
    `SELECT * FROM invoice_designs WHERE org_id = ? AND id = ?`,
    [orgId, id],
  );
  return row ? rowToDesign(row) : null;
}

export async function getDesignWithLogoKeys(
  orgId: string,
  id: string,
): Promise<{ design: InvoiceDesign; sellerLogoKey: string | null; clientLogoKey: string | null } | null> {
  const row = await get<DesignRow>(
    `SELECT * FROM invoice_designs WHERE org_id = ? AND id = ?`,
    [orgId, id],
  );
  if (!row) return null;
  return {
    design: rowToDesign(row),
    sellerLogoKey: row.seller_logo_key,
    clientLogoKey: row.client_logo_key,
  };
}

export async function insertDesign(
  orgId: string,
  input: Omit<InvoiceDesign, "id"> & { sellerLogoKey?: string | null; clientLogoKey?: string | null },
): Promise<InvoiceDesign> {
  const id = crypto.randomUUID();
  await run(
    `INSERT INTO invoice_designs (
      id, org_id, title, is_template, theme_id, paper_size, accent_color, font_pair, density,
      show_qr, show_client_logo, show_tax_column, show_unit_column,
      doc_type, invoice_number, issue_date, due_date, currency, status, discount_cents,
      seller_json, client_json, lines_json, payment_json,
      notes, vat_exemption_note, seller_logo_key, client_logo_key,
      source_app_slug, source_invoice_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      orgId,
      input.title,
      input.isTemplate ? 1 : 0,
      input.themeId,
      input.paperSize,
      input.accentColor,
      input.fontPair,
      input.density,
      input.showQr ? 1 : 0,
      input.showClientLogo ? 1 : 0,
      input.showTaxColumn ? 1 : 0,
      input.showUnitColumn ? 1 : 0,
      input.docType,
      input.invoiceNumber,
      input.issueDate,
      input.dueDate,
      input.currency,
      input.status,
      Math.max(0, Math.round(input.discountCents ?? 0)),
      JSON.stringify(input.seller),
      JSON.stringify(input.client),
      JSON.stringify(input.lines),
      JSON.stringify(input.payment),
      input.notes ?? "",
      input.vatExemptionNote ?? "",
      input.sellerLogoKey ?? null,
      input.clientLogoKey ?? null,
      input.sourceAppSlug ?? null,
      input.sourceInvoiceId ?? null,
    ],
  );
  const created = await getDesign(orgId, id);
  if (!created) throw new Error("Failed to read created design");
  return created;
}

export async function updateDesign(
  orgId: string,
  id: string,
  patch: Partial<InvoiceDesign> & { sellerLogoKey?: string | null; clientLogoKey?: string | null },
): Promise<InvoiceDesign | null> {
  const existing = await get<DesignRow>(
    `SELECT * FROM invoice_designs WHERE org_id = ? AND id = ?`,
    [orgId, id],
  );
  if (!existing) return null;

  const cur = rowToDesign(existing);
  const next = {
    title: patch.title ?? cur.title,
    isTemplate: patch.isTemplate ?? cur.isTemplate,
    themeId: patch.themeId ?? cur.themeId,
    paperSize: patch.paperSize ?? cur.paperSize,
    accentColor: patch.accentColor ?? cur.accentColor,
    fontPair: patch.fontPair ?? cur.fontPair,
    density: patch.density ?? cur.density,
    showQr: patch.showQr ?? cur.showQr,
    showClientLogo: patch.showClientLogo ?? cur.showClientLogo,
    showTaxColumn: patch.showTaxColumn ?? cur.showTaxColumn,
    showUnitColumn: patch.showUnitColumn ?? cur.showUnitColumn,
    docType: patch.docType ?? cur.docType,
    invoiceNumber: patch.invoiceNumber ?? cur.invoiceNumber,
    issueDate: patch.issueDate ?? cur.issueDate,
    dueDate: patch.dueDate ?? cur.dueDate,
    currency: patch.currency ?? cur.currency,
    status: patch.status ?? cur.status,
    discountCents: patch.discountCents ?? cur.discountCents ?? 0,
    seller: patch.seller ?? cur.seller,
    client: patch.client ?? cur.client,
    lines: patch.lines ?? cur.lines,
    payment: patch.payment ?? cur.payment,
    notes: patch.notes ?? cur.notes,
    vatExemptionNote: patch.vatExemptionNote ?? cur.vatExemptionNote,
    sellerLogoKey: patch.sellerLogoKey !== undefined ? patch.sellerLogoKey : existing.seller_logo_key,
    clientLogoKey: patch.clientLogoKey !== undefined ? patch.clientLogoKey : existing.client_logo_key,
  };

  await run(
    `UPDATE invoice_designs SET
      title = ?, is_template = ?, theme_id = ?, paper_size = ?, accent_color = ?, font_pair = ?, density = ?,
      show_qr = ?, show_client_logo = ?, show_tax_column = ?, show_unit_column = ?,
      doc_type = ?, invoice_number = ?, issue_date = ?, due_date = ?, currency = ?, status = ?, discount_cents = ?,
      seller_json = ?, client_json = ?, lines_json = ?, payment_json = ?,
      notes = ?, vat_exemption_note = ?, seller_logo_key = ?, client_logo_key = ?,
      updated_at = datetime('now')
     WHERE org_id = ? AND id = ?`,
    [
      next.title,
      next.isTemplate ? 1 : 0,
      next.themeId,
      next.paperSize,
      next.accentColor,
      next.fontPair,
      next.density,
      next.showQr ? 1 : 0,
      next.showClientLogo ? 1 : 0,
      next.showTaxColumn ? 1 : 0,
      next.showUnitColumn ? 1 : 0,
      next.docType,
      next.invoiceNumber,
      next.issueDate,
      next.dueDate,
      next.currency,
      next.status,
      Math.max(0, Math.round(next.discountCents ?? 0)),
      JSON.stringify(next.seller),
      JSON.stringify(next.client),
      JSON.stringify(next.lines),
      JSON.stringify(next.payment),
      next.notes,
      next.vatExemptionNote,
      next.sellerLogoKey,
      next.clientLogoKey,
      orgId,
      id,
    ],
  );
  return getDesign(orgId, id);
}

export async function deleteDesign(orgId: string, id: string): Promise<boolean> {
  const existing = await get<{ id: string }>(
    `SELECT id FROM invoice_designs WHERE org_id = ? AND id = ?`,
    [orgId, id],
  );
  if (!existing) return false;
  await run(`DELETE FROM invoice_designs WHERE org_id = ? AND id = ?`, [orgId, id]);
  return true;
}

export async function getBrandProfile(orgId: string): Promise<BrandProfile> {
  const row = await get<BrandRow>(`SELECT * FROM brand_profiles WHERE org_id = ?`, [orgId]);
  if (!row) {
    return {
      name: "",
      tagline: "",
      address: "",
      email: "",
      website: "",
      vatNumber: "",
      registrationNumber: "",
      iban: "",
      bic: "",
      bankName: "",
      logoKey: null,
      logoUrl: null,
      defaultThemeId: "swiss-minimal",
      defaultAccent: "#DF3656",
      defaultCurrency: "EUR",
      defaultPaymentTerms: "Payment due within 14 days. Please include the invoice number as reference.",
    };
  }
  return {
    name: row.name,
    tagline: row.tagline,
    address: row.address,
    email: row.email,
    website: row.website,
    vatNumber: row.vat_number,
    registrationNumber: row.registration_number,
    iban: row.iban,
    bic: row.bic,
    bankName: row.bank_name,
    logoKey: row.logo_key,
    logoUrl: logoUrlForKey(row.logo_key),
    defaultThemeId: (row.default_theme_id || "swiss-minimal") as BrandProfile["defaultThemeId"],
    defaultAccent: row.default_accent || "#DF3656",
    defaultCurrency: row.default_currency || "EUR",
    defaultPaymentTerms: row.default_payment_terms,
  };
}

export async function upsertBrandProfile(
  orgId: string,
  patch: Partial<BrandProfile>,
): Promise<BrandProfile> {
  const cur = await getBrandProfile(orgId);
  const next = { ...cur, ...patch };
  await run(
    `INSERT INTO brand_profiles (
      id, org_id, name, tagline, address, email, website, vat_number, registration_number,
      iban, bic, bank_name, logo_key, default_theme_id, default_accent, default_currency, default_payment_terms
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(org_id) DO UPDATE SET
      name = excluded.name,
      tagline = excluded.tagline,
      address = excluded.address,
      email = excluded.email,
      website = excluded.website,
      vat_number = excluded.vat_number,
      registration_number = excluded.registration_number,
      iban = excluded.iban,
      bic = excluded.bic,
      bank_name = excluded.bank_name,
      logo_key = excluded.logo_key,
      default_theme_id = excluded.default_theme_id,
      default_accent = excluded.default_accent,
      default_currency = excluded.default_currency,
      default_payment_terms = excluded.default_payment_terms,
      updated_at = datetime('now')`,
    [
      orgId,
      orgId,
      next.name,
      next.tagline,
      next.address,
      next.email,
      next.website,
      next.vatNumber,
      next.registrationNumber,
      next.iban,
      next.bic,
      next.bankName,
      next.logoKey,
      next.defaultThemeId,
      next.defaultAccent,
      next.defaultCurrency,
      next.defaultPaymentTerms,
    ],
  );
  return getBrandProfile(orgId);
}
