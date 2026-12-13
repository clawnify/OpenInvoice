import { createApp, orgId } from "@clawnify/app";
import { renderPDF } from "@clawnify/services";
import { createRoute, z } from "@hono/zod-openapi";
import { initDB } from "./db";
import type { Env } from "./env";
import {
  deleteDesign,
  getBrandProfile,
  getDesign,
  getDesignWithLogoKeys,
  getNextInvoiceNumberForOrg,
  insertDesign,
  listDesigns,
  listRecentClients,
  updateDesign,
  upsertBrandProfile,
} from "./store";
import { getLogo, initUploads, logoDataUrl, logoUrlForKey, putLogo } from "./uploads";
import { createStarterDesign } from "../shared/presets";
import { renderInvoiceHTML } from "../shared/render-invoice";
import type { InvoiceDesign, ThemeId } from "../shared/types";

const app = createApp<Env>({
  title: "OpenInvoice",
  version: "1.0.0",
  description:
    "Standalone invoice designer with Swiss minimal and dark monospace themes, custom logos, SEPA QR codes, and PDF export. Integrates with OpenBooks.",
});

app.use("*", async (c, next) => {
  initDB(c.env);
  initUploads(c.env.UPLOADS);
  await next();
});

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: err.message || String(err) }, 500);
});

async function withInlinedLogos(
  design: InvoiceDesign,
  sellerLogoKey: string | null,
  clientLogoKey: string | null,
): Promise<InvoiceDesign> {
  const [sellerDataUrl, clientDataUrl] = await Promise.all([
    logoDataUrl(sellerLogoKey),
    logoDataUrl(clientLogoKey),
  ]);
  return {
    ...design,
    sellerLogoUrl: sellerDataUrl ?? design.sellerLogoUrl,
    clientLogoUrl: clientDataUrl ?? design.clientLogoUrl,
  };
}

const PartySchema = z.object({
  name: z.string(),
  contactName: z.string().optional(),
  address: z.string(),
  email: z.string(),
  website: z.string().optional(),
  vatNumber: z.string().optional(),
  registrationNumber: z.string().optional(),
});

const LineSchema = z.object({
  id: z.string(),
  description: z.string(),
  detail: z.string().optional(),
  quantity: z.number(),
  unit: z.string(),
  unitPriceCents: z.number(),
  vatRate: z.number(),
});

const PaymentSchema = z.object({
  iban: z.string(),
  bic: z.string(),
  bankName: z.string(),
  reference: z.string(),
  qrPayload: z.string(),
});

const DesignInputSchema = z.object({
  title: z.string().min(1).optional(),
  isTemplate: z.boolean().optional(),
  themeId: z.enum(["swiss-minimal", "mono-dark", "editorial-warm", "studio-grid"]).optional(),
  paperSize: z.enum(["A4", "Letter"]).optional(),
  accentColor: z.string().optional(),
  fontPair: z.enum(["sans", "mono", "serif"]).optional(),
  density: z.enum(["comfortable", "compact"]).optional(),
  showQr: z.boolean().optional(),
  showClientLogo: z.boolean().optional(),
  showTaxColumn: z.boolean().optional(),
  showUnitColumn: z.boolean().optional(),
  docType: z.enum(["invoice", "quote", "credit_note"]).optional(),
  invoiceNumber: z.string().optional(),
  issueDate: z.string().optional(),
  dueDate: z.string().optional(),
  currency: z.string().optional(),
  status: z.enum(["draft", "issued", "sent", "paid", "overdue"]).optional(),
  discountCents: z.number().min(0).optional(),
  seller: PartySchema.optional(),
  client: PartySchema.optional(),
  lines: z.array(LineSchema).optional(),
  payment: PaymentSchema.optional(),
  notes: z.string().optional(),
  vatExemptionNote: z.string().optional(),
  sourceAppSlug: z.string().nullable().optional(),
  sourceInvoiceId: z.string().nullable().optional(),
});

// ── Designs CRUD ──────────────────────────────────────────────────────────────

app.openapi(
  createRoute({
    method: "get",
    path: "/api/designs",
    summary: "List invoice designs and templates for the workspace",
    responses: {
      200: { description: "List of designs", content: { "application/json": { schema: z.object({ designs: z.array(z.any()) }) } } },
      403: { description: "Missing workspace" },
    },
  }),
  async (c) => {
    const o = orgId(c);
    if (!o) return c.json({ error: "Missing workspace" }, 403);
    const designs = await listDesigns(o);
    return c.json({ designs });
  },
);

app.openapi(
  createRoute({
    method: "post",
    path: "/api/designs",
    summary: "Create a new invoice design (from preset or OpenBooks payload)",
    request: { body: { content: { "application/json": { schema: DesignInputSchema } } } },
    responses: {
      201: { description: "Created design", content: { "application/json": { schema: z.object({ design: z.any() }) } } },
      403: { description: "Missing workspace" },
    },
  }),
  async (c) => {
    const o = orgId(c);
    if (!o) return c.json({ error: "Missing workspace" }, 403);
    const body = c.req.valid("json");
    const brand = await getBrandProfile(o);
    const themeId: ThemeId = body.themeId ?? brand.defaultThemeId ?? "swiss-minimal";
    const starter = createStarterDesign(themeId);
    const merged: Omit<InvoiceDesign, "id"> & { sellerLogoKey?: string | null } = {
      ...starter,
      ...body,
      title: body.title ?? (body.client?.name ? `${body.client.name} — ${body.invoiceNumber ?? starter.invoiceNumber}` : starter.title),
      accentColor: body.accentColor ?? (brand.name ? brand.defaultAccent : starter.accentColor),
      currency: body.currency ?? (brand.name ? brand.defaultCurrency : starter.currency),
      seller: body.seller ?? (brand.name ? {
        name: brand.name,
        address: brand.address,
        email: brand.email,
        website: brand.website,
        vatNumber: brand.vatNumber,
        registrationNumber: brand.registrationNumber,
      } : starter.seller),
      payment: body.payment ?? (brand.iban ? {
        iban: brand.iban,
        bic: brand.bic,
        bankName: brand.bankName,
        reference: body.invoiceNumber ?? starter.invoiceNumber,
        qrPayload: "",
      } : starter.payment),
      sellerLogoKey: brand.logoKey,
    };
    const design = await insertDesign(o, merged);
    return c.json({ design }, 201);
  },
);

app.openapi(
  createRoute({
    method: "get",
    path: "/api/designs/{id}",
    summary: "Get a single invoice design",
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: { description: "Design", content: { "application/json": { schema: z.object({ design: z.any() }) } } },
      403: { description: "Missing workspace" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const o = orgId(c);
    if (!o) return c.json({ error: "Missing workspace" }, 403);
    const { id } = c.req.valid("param");
    const design = await getDesign(o, id);
    if (!design) return c.json({ error: "Design not found" }, 404);
    return c.json({ design });
  },
);

app.openapi(
  createRoute({
    method: "patch",
    path: "/api/designs/{id}",
    summary: "Update an invoice design",
    request: {
      params: z.object({ id: z.string() }),
      body: { content: { "application/json": { schema: DesignInputSchema } } },
    },
    responses: {
      200: { description: "Updated design", content: { "application/json": { schema: z.object({ design: z.any() }) } } },
      403: { description: "Missing workspace" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const o = orgId(c);
    if (!o) return c.json({ error: "Missing workspace" }, 403);
    const { id } = c.req.valid("param");
    const patch = c.req.valid("json");
    const design = await updateDesign(o, id, patch);
    if (!design) return c.json({ error: "Design not found" }, 404);
    return c.json({ design });
  },
);

app.openapi(
  createRoute({
    method: "delete",
    path: "/api/designs/{id}",
    summary: "Delete an invoice design",
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: { description: "Deleted", content: { "application/json": { schema: z.object({ ok: z.boolean() }) } } },
      403: { description: "Missing workspace" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const o = orgId(c);
    if (!o) return c.json({ error: "Missing workspace" }, 403);
    const { id } = c.req.valid("param");
    const ok = await deleteDesign(o, id);
    if (!ok) return c.json({ error: "Design not found" }, 404);
    return c.json({ ok: true });
  },
);

// ── Quick Invoice Helpers (Recent Clients & Create from Template) ────────────

app.openapi(
  createRoute({
    method: "get",
    path: "/api/clients",
    summary: "List recent clients and the next sequential invoice number for quick invoice creation",
    responses: {
      200: {
        description: "Recent clients and next invoice number",
        content: {
          "application/json": {
            schema: z.object({ clients: z.array(PartySchema), nextNumber: z.string() }),
          },
        },
      },
      403: { description: "Missing workspace" },
    },
  }),
  async (c) => {
    const o = orgId(c);
    if (!o) return c.json({ error: "Missing workspace" }, 403);
    const [clients, nextNumber] = await Promise.all([
      listRecentClients(o),
      getNextInvoiceNumberForOrg(o),
    ]);
    return c.json({ clients, nextNumber });
  },
);

app.openapi(
  createRoute({
    method: "post",
    path: "/api/templates/{id}/create-invoice",
    summary: "Create a new invoice from a saved template without modifying the template",
    request: {
      params: z.object({ id: z.string() }),
      body: { content: { "application/json": { schema: DesignInputSchema } } },
    },
    responses: {
      201: { description: "Created invoice", content: { "application/json": { schema: z.object({ design: z.any() }) } } },
      403: { description: "Missing workspace" },
      404: { description: "Template not found" },
    },
  }),
  async (c) => {
    const o = orgId(c);
    if (!o) return c.json({ error: "Missing workspace" }, 403);
    const { id } = c.req.valid("param");
    const found = await getDesignWithLogoKeys(o, id);
    if (!found) return c.json({ error: "Template not found" }, 404);

    const body = c.req.valid("json");
    const tpl = found.design;
    const nextNum = body.invoiceNumber?.trim() || (await getNextInvoiceNumberForOrg(o));
    const today = new Date().toISOString().slice(0, 10);
    const due = new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10);
    const client = body.client ?? tpl.client;
    const title =
      body.title?.trim() ||
      `${client.name || "Client"} — ${nextNum}`;

    const design = await insertDesign(o, {
      ...tpl,
      ...body,
      title,
      isTemplate: false,
      docType: body.docType ?? tpl.docType,
      status: body.status ?? "draft",
      invoiceNumber: nextNum,
      issueDate: body.issueDate ?? today,
      dueDate: body.dueDate ?? due,
      client,
      lines: body.lines ?? tpl.lines,
      payment: {
        ...(body.payment ?? tpl.payment),
        reference: body.payment?.reference || nextNum,
      },
      sellerLogoKey: found.sellerLogoKey,
      clientLogoKey: null,
    });
    return c.json({ design }, 201);
  },
);

// ── HTML & PDF Rendering (also callable by OpenBooks via app proxy) ───────────

app.openapi(
  createRoute({
    method: "get",
    path: "/api/designs/{id}/html",
    summary: "Render a design to standalone print-ready HTML",
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: { description: "HTML document" },
      403: { description: "Missing workspace" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const o = orgId(c);
    if (!o) return c.json({ error: "Missing workspace" }, 403);
    const { id } = c.req.valid("param");
    const found = await getDesignWithLogoKeys(o, id);
    if (!found) return c.json({ error: "Design not found" }, 404);
    const inline = c.req.query("inline") === "1";
    const design = inline ? await withInlinedLogos(found.design, found.sellerLogoKey, found.clientLogoKey) : found.design;
    const html = renderInvoiceHTML(design);
    return c.html(html);
  },
);

app.openapi(
  createRoute({
    method: "get",
    path: "/api/designs/{id}/pdf",
    summary: "Render a design to PDF via Clawnify managed PDF service",
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: { description: "PDF bytes" },
      403: { description: "Missing workspace" },
      404: { description: "Not found" },
      501: { description: "PDF service not configured locally" },
    },
  }),
  async (c) => {
    const o = orgId(c);
    if (!o) return c.json({ error: "Missing workspace" }, 403);
    const { id } = c.req.valid("param");
    const found = await getDesignWithLogoKeys(o, id);
    if (!found) return c.json({ error: "Design not found" }, 404);

    if (!c.env.CLAWNIFY_TOKEN) {
      return c.json(
        { error: "no_backend", message: "PDF rendering service is available when deployed on Clawnify. Use Print / Save as PDF in local dev." },
        501,
      );
    }

    const design = await withInlinedLogos(found.design, found.sellerLogoKey, found.clientLogoKey);
    const html = renderInvoiceHTML(design);
    const pdf = await renderPDF(c.env, {
      html,
      format: design.paperSize,
      printBackground: true,
    });
    const filename = `${(design.invoiceNumber || "invoice").replace(/[^a-zA-Z0-9._-]/g, "_")}.pdf`;
    return new Response(pdf.buffer as ArrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  },
);

app.openapi(
  createRoute({
    method: "post",
    path: "/api/render/html",
    summary: "Stateless render of an invoice payload using a saved design theme or preset (used by OpenBooks)",
    request: {
      body: {
        content: {
          "application/json": {
            schema: DesignInputSchema.extend({ designId: z.string().optional() }),
          },
        },
      },
    },
    responses: {
      200: { description: "Rendered HTML", content: { "application/json": { schema: z.object({ html: z.string() }) } } },
      403: { description: "Missing workspace" },
    },
  }),
  async (c) => {
    const o = orgId(c);
    if (!o) return c.json({ error: "Missing workspace" }, 403);
    const body = c.req.valid("json");
    const found = body.designId ? await getDesignWithLogoKeys(o, body.designId) : null;
    const base = found
      ? await withInlinedLogos(found.design, found.sellerLogoKey, found.clientLogoKey)
      : { id: "temp", ...createStarterDesign(body.themeId ?? "swiss-minimal") };
    const merged: InvoiceDesign = {
      ...base,
      ...body,
      seller: body.seller ?? base.seller,
      client: body.client ?? base.client,
      lines: body.lines ?? base.lines,
      payment: body.payment ?? base.payment,
    };
    return c.json({ html: renderInvoiceHTML(merged) });
  },
);

// ── Brand Profile & Logo Uploads ──────────────────────────────────────────────

app.openapi(
  createRoute({
    method: "get",
    path: "/api/brand",
    summary: "Get workspace brand profile",
    responses: {
      200: { description: "Brand profile", content: { "application/json": { schema: z.object({ brand: z.any() }) } } },
      403: { description: "Missing workspace" },
    },
  }),
  async (c) => {
    const o = orgId(c);
    if (!o) return c.json({ error: "Missing workspace" }, 403);
    const brand = await getBrandProfile(o);
    return c.json({ brand });
  },
);

app.openapi(
  createRoute({
    method: "put",
    path: "/api/brand",
    summary: "Update workspace brand profile",
    request: { body: { content: { "application/json": { schema: z.record(z.any()) } } } },
    responses: {
      200: { description: "Updated brand profile", content: { "application/json": { schema: z.object({ brand: z.any() }) } } },
      403: { description: "Missing workspace" },
    },
  }),
  async (c) => {
    const o = orgId(c);
    if (!o) return c.json({ error: "Missing workspace" }, 403);
    const body = c.req.valid("json");
    const brand = await upsertBrandProfile(o, body);
    return c.json({ brand });
  },
);

app.post("/api/designs/:id/logo", async (c) => {
  const o = orgId(c);
  if (!o) return c.json({ error: "Missing workspace" }, 403);
  const id = c.req.param("id");
  const kind = (c.req.query("kind") === "client" ? "client" : "seller") as "seller" | "client";
  const form = await c.req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return c.json({ error: "Missing file" }, 400);

  const key = await putLogo(o, kind, file);
  const patch = kind === "client" ? { clientLogoKey: key } : { sellerLogoKey: key };
  const design = await updateDesign(o, id, patch);
  if (!design) return c.json({ error: "Design not found" }, 404);
  return c.json({ design, url: logoUrlForKey(key) });
});

app.post("/api/brand/logo", async (c) => {
  const o = orgId(c);
  if (!o) return c.json({ error: "Missing workspace" }, 403);
  const form = await c.req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return c.json({ error: "Missing file" }, 400);
  const key = await putLogo(o, "brand", file);
  const brand = await upsertBrandProfile(o, { logoKey: key });
  return c.json({ brand, url: logoUrlForKey(key) });
});

app.get("/api/uploads/:key", async (c) => {
  const o = orgId(c);
  if (!o) return c.json({ error: "Missing workspace" }, 403);
  const key = decodeURIComponent(c.req.param("key"));
  if (!key.startsWith(`${o}/`)) return c.json({ error: "Forbidden" }, 403);
  const obj = await getLogo(key);
  if (!obj) return c.json({ error: "Not found" }, 404);
  return new Response(obj.body, {
    headers: {
      "Content-Type": obj.httpMetadata?.contentType ?? "image/png",
      "Cache-Control": "private, max-age=3600",
    },
  });
});

export default app;
