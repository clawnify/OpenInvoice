import { useEffect, useMemo, useRef, useState } from "react";
import { openInDashboard } from "@clawnify/app/client";
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Download,
  FilePlus2,
  FileText,
  Moon,
  Palette,
  Plus,
  Printer,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { BrandKitModal } from "./components/BrandKitModal";
import { QuickInvoiceModal } from "./components/QuickInvoiceModal";
import { ThemeThumbnail } from "./components/ThemeThumbnail";
import { THEME_PRESETS } from "../shared/presets";
import { renderInvoiceHTML } from "../shared/render-invoice";
import {
  computeTotals,
  formatMoney,
  type BrandProfile,
  type Density,
  type DocType,
  type FontPair,
  type InvoiceDesign,
  type InvoiceLine,
  type InvoiceStatus,
  type PaperSize,
  type PartyInfo,
  type ThemeId,
} from "../shared/types";

type LeftTab = "details" | "parties" | "items" | "payment";
type ZoomMode = "fit" | "75" | "100";

const ACCENT_SWATCHES = [
  "#DF3656",
  "#1B1A19",
  "#2563EB",
  "#059669",
  "#B45309",
  "#7C3AED",
];

function safeReturnPath(raw: string | null): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || /[\s\\]/.test(raw) || raw.length > 1500) {
    return null;
  }
  return raw;
}

function getQueryParams() {
  const sp = new URLSearchParams(window.location.search);
  return {
    designId: sp.get("design"),
    originSlug: sp.get("origin"),
    invoiceId: sp.get("invoice_id"),
    returnPath: safeReturnPath(sp.get("return_path")),
    uiTheme: (sp.get("ui_theme") === "dark" ? "dark" : sp.get("ui_theme") === "light" ? "light" : null) as
      | "light"
      | "dark"
      | null,
  };
}

export function App() {
  const [designs, setDesigns] = useState<InvoiceDesign[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [brand, setBrand] = useState<BrandProfile | null>(null);
  const [leftTab, setLeftTab] = useState<LeftTab>("details");
  const [zoom, setZoom] = useState<ZoomMode>("fit");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [showBrandModal, setShowBrandModal] = useState(false);
  const [showQuickInvoice, setShowQuickInvoice] = useState(false);
  const [recentClients, setRecentClients] = useState<PartyInfo[]>([]);
  const [nextInvoiceNum, setNextInvoiceNum] = useState("INV-2026-0001");
  const [showInspector, setShowInspector] = useState(true);
  const [showNewMenu, setShowNewMenu] = useState(false);
  const [loading, setLoading] = useState(true);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [uiTheme, setUiTheme] = useState<"light" | "dark">(() => {
    const q = getQueryParams().uiTheme;
    if (q) return q;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-ui-theme", uiTheme);
  }, [uiTheme]);

  const saveTimerRef = useRef<number | null>(null);
  const query = useMemo(() => getQueryParams(), []);

  const templates = useMemo(() => designs.filter((d) => d.isTemplate), [designs]);
  const invoices = useMemo(() => designs.filter((d) => !d.isTemplate), [designs]);

  const active = useMemo(
    () => designs.find((d) => d.id === activeId) ?? designs[0] ?? null,
    [designs, activeId],
  );

  async function openQuickInvoiceForm() {
    try {
      const res = await fetch("/api/clients");
      if (res.ok) {
        const data = (await res.json()) as { clients: PartyInfo[]; nextNumber: string };
        setRecentClients(data.clients);
        setNextInvoiceNum(data.nextNumber);
      }
    } catch {
      /* keep defaults */
    }
    setShowQuickInvoice(true);
  }

  useEffect(() => {
    void (async () => {
      try {
        const [dRes, bRes] = await Promise.all([fetch("/api/designs"), fetch("/api/brand")]);
        if (dRes.ok) {
          const dJson = (await dRes.json()) as { designs: InvoiceDesign[] };
          setDesigns(dJson.designs);
          if (query.designId && dJson.designs.some((x) => x.id === query.designId)) {
            setActiveId(query.designId);
          } else if (dJson.designs[0]) {
            setActiveId(dJson.designs[0].id);
          }
        }
        if (bRes.ok) {
          const bJson = (await bRes.json()) as { brand: BrandProfile };
          setBrand(bJson.brand);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [query.designId]);

  const previewHtml = useMemo(() => {
    if (!active) return "";
    return renderInvoiceHTML(active, { forPreview: true });
  }, [active]);

  const totals = useMemo(() => (active ? computeTotals(active.lines, active.discountCents ?? 0) : null), [active]);

  function updateActive(updater: (prev: InvoiceDesign) => InvoiceDesign) {
    if (!active) return;
    const next = updater(active);
    setDesigns((prev) => prev.map((d) => (d.id === next.id ? next : d)));
    setSaveState("saving");
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void persistDesign(next);
    }, 450);
  }

  async function persistDesign(design: InvoiceDesign) {
    try {
      const res = await fetch(`/api/designs/${design.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: design.title,
          isTemplate: design.isTemplate,
          themeId: design.themeId,
          paperSize: design.paperSize,
          accentColor: design.accentColor,
          fontPair: design.fontPair,
          density: design.density,
          showQr: design.showQr,
          showClientLogo: design.showClientLogo,
          showTaxColumn: design.showTaxColumn,
          showUnitColumn: design.showUnitColumn,
          docType: design.docType,
          invoiceNumber: design.invoiceNumber,
          issueDate: design.issueDate,
          dueDate: design.dueDate,
          currency: design.currency,
          status: design.status,
          discountCents: design.discountCents ?? 0,
          seller: design.seller,
          client: design.client,
          lines: design.lines,
          payment: design.payment,
          notes: design.notes,
          vatExemptionNote: design.vatExemptionNote,
        }),
      });
      setSaveState(res.ok ? "saved" : "error");
    } catch {
      setSaveState("error");
    }
  }

  async function createDesign(themeId: ThemeId, isTemplate = false) {
    setShowNewMenu(false);
    const preset = THEME_PRESETS.find((t) => t.id === themeId);
    const res = await fetch("/api/designs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        themeId,
        isTemplate,
        ...(isTemplate && preset ? { title: `${preset.name} Template` } : {}),
      }),
    });
    if (res.ok) {
      const { design } = (await res.json()) as { design: InvoiceDesign };
      setDesigns((prev) => [design, ...prev]);
      setActiveId(design.id);
      setShowInspector(true);
    }
  }

  async function duplicateActive() {
    if (!active) return;
    const res = await fetch("/api/designs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...active,
        title: `${active.title} (Copy)`,
      }),
    });
    if (res.ok) {
      const { design } = (await res.json()) as { design: InvoiceDesign };
      setDesigns((prev) => [design, ...prev]);
      setActiveId(design.id);
    }
  }

  async function deleteActive() {
    if (!active || designs.length <= 1) return;
    const res = await fetch(`/api/designs/${active.id}`, { method: "DELETE" });
    if (res.ok) {
      const remaining = designs.filter((d) => d.id !== active.id);
      setDesigns(remaining);
      setActiveId(remaining[0]?.id ?? null);
    }
  }

  async function uploadDesignLogo(kind: "seller" | "client", file: File) {
    if (!active) return;
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`/api/designs/${active.id}/logo?kind=${kind}`, {
      method: "POST",
      body: form,
    });
    if (res.ok) {
      const { design } = (await res.json()) as { design: InvoiceDesign };
      setDesigns((prev) => prev.map((d) => (d.id === design.id ? design : d)));
    }
  }

  async function handleExportPdf(target?: InvoiceDesign) {
    const doc = target ?? active;
    if (!doc) return;
    setExportingPdf(true);
    try {
      if (!target) await persistDesign(doc);
      const res = await fetch(`/api/designs/${doc.id}/pdf`);
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${doc.invoiceNumber || "invoice"}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
        return;
      }
      // Fallback for local dev when Clawnify PDF service token is not configured
      handlePrint(doc);
    } finally {
      setExportingPdf(false);
    }
  }

  function handlePrint(target?: InvoiceDesign) {
    const doc = target ?? active;
    if (!doc) return;
    const html = renderInvoiceHTML(doc);
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    window.setTimeout(() => win.print(), 350);
  }

  function handleExportHtml() {
    if (!active) return;
    const html = renderInvoiceHTML(active);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${active.invoiceNumber || "invoice"}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleUseInOpenBooks() {
    if (!active || !query.originSlug) return;
    await persistDesign(active);
    let targetPath: string;
    if (query.returnPath) {
      const sep = query.returnPath.includes("?") ? "&" : "?";
      targetPath = `${query.returnPath}${sep}invoice_design_id=${encodeURIComponent(active.id)}`;
    } else if (query.invoiceId) {
      targetPath = `/invoices/${encodeURIComponent(query.invoiceId)}?invoice_design_id=${encodeURIComponent(active.id)}`;
    } else {
      targetPath = `/?invoice_design_id=${encodeURIComponent(active.id)}`;
    }
    openInDashboard({ kind: "app", slug: query.originSlug, path: targetPath });
  }

  function addLine() {
    if (!active) return;
    const newLine: InvoiceLine = {
      id: `l-${Date.now()}`,
      description: "New service or product",
      detail: "",
      quantity: 1,
      unit: "unit",
      unitPriceCents: 10000,
      vatRate: 21,
    };
    updateActive((d) => ({ ...d, lines: [...d.lines, newLine] }));
  }

  function updateLine(lineId: string, patch: Partial<InvoiceLine>) {
    updateActive((d) => ({
      ...d,
      lines: d.lines.map((l) => (l.id === lineId ? { ...l, ...patch } : l)),
    }));
  }

  function removeLine(lineId: string) {
    updateActive((d) => ({
      ...d,
      lines: d.lines.filter((l) => l.id !== lineId),
    }));
  }

  const rawW = active?.paperSize === "Letter" ? 816 : 794;
  const rawH = active?.paperSize === "Letter" ? 1056 : 1123;
  const scale = zoom === "100" ? 1 : zoom === "75" ? 0.75 : 0.66;

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-surface-sunken text-sm text-muted">
        Loading Invoice Designer…
      </div>
    );
  }

  if (!active) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-surface-sunken gap-3">
        <p className="text-sm text-muted">No invoice designs yet.</p>
        <button
          type="button"
          onClick={() => void createDesign("swiss-minimal")}
          className="px-3.5 py-2 rounded-md bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover"
        >
          Create first invoice design
        </button>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-background text-foreground overflow-hidden">
      {/* Top Studio Toolbar */}
      <header className="h-12 shrink-0 border-b border-border bg-surface px-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {query.originSlug && (
            <button
              type="button"
              onClick={() => void handleUseInOpenBooks()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md shadow-edge bg-surface-sunken text-xs font-medium text-foreground hover:bg-border/40"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to OpenBooks
            </button>
          )}

          <div className="flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-accent shrink-0" />
            <select
              aria-label="Select invoice design"
              value={active.id}
              onChange={(e) => {
                const nextId = e.target.value;
                setActiveId(nextId);
                const found = designs.find((x) => x.id === nextId);
                if (found?.isTemplate) setShowInspector(true);
              }}
              className="h-8 max-w-[220px] rounded-md shadow-edge bg-surface px-2 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {templates.length > 0 && (
                <optgroup label="Templates">
                  {templates.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </optgroup>
              )}
              {invoices.length > 0 && (
                <optgroup label="Invoices">
                  {invoices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <button
            type="button"
            onClick={() => void openQuickInvoiceForm()}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md bg-accent text-on-accent text-xs font-medium hover:bg-accent-hover"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            New invoice
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNewMenu((v) => !v)}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md shadow-edge bg-surface text-xs font-medium text-foreground hover:bg-surface-sunken"
            >
              <Plus className="w-3.5 h-3.5" />
              New template
            </button>
            {showNewMenu && (
              <div className="absolute left-0 mt-1 w-56 rounded-lg bg-surface shadow-float py-1 z-40">
                {THEME_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => void createDesign(p.id, true)}
                    className="w-full text-left px-3 py-2 hover:bg-surface-sunken"
                  >
                    <div className="text-xs font-medium text-foreground">{p.name}</div>
                    <div className="text-[11px] text-muted truncate">{p.tagline}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <input
            aria-label="Design title"
            value={active.title}
            onChange={(e) => updateActive((d) => ({ ...d, title: e.target.value }))}
            className="hidden md:block h-8 w-52 px-2 rounded-md hover:shadow-edge focus:shadow-edge focus:outline-none text-xs font-medium text-foreground bg-transparent"
          />

          <span className="text-[11px] text-faint hidden sm:inline">
            {saveState === "saving"
              ? "Saving…"
              : saveState === "saved"
                ? "Saved"
                : saveState === "error"
                  ? "Save failed"
                  : ""}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setUiTheme((t) => (t === "dark" ? "light" : "dark"))}
            className="inline-flex items-center gap-1 h-8 px-2 rounded-md shadow-edge bg-surface text-xs text-muted hover:text-foreground hover:bg-surface-sunken"
            title={uiTheme === "dark" ? "Switch to light studio" : "Switch to dark studio"}
            aria-label={uiTheme === "dark" ? "Switch to light studio" : "Switch to dark studio"}
          >
            {uiTheme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleExportHtml}
            className="inline-flex items-center gap-1 h-8 px-2 rounded-md shadow-edge bg-surface text-xs text-muted hover:text-foreground hover:bg-surface-sunken"
            title="Download standalone HTML"
            aria-label="Download standalone HTML"
          >
            <Code2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowBrandModal(true)}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md shadow-edge bg-surface text-xs font-medium text-foreground hover:bg-surface-sunken"
          >
            <Palette className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Brand kit</span>
          </button>

          <button
            type="button"
            onClick={() => void duplicateActive()}
            className="inline-flex items-center gap-1 h-8 px-2 rounded-md shadow-edge bg-surface text-xs text-muted hover:text-foreground hover:bg-surface-sunken"
            title="Duplicate design"
            aria-label="Duplicate design"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          {designs.length > 1 && (
            <button
              type="button"
              onClick={() => void deleteActive()}
              className="inline-flex items-center gap-1 h-8 px-2 rounded-md shadow-edge bg-surface text-xs text-muted hover:text-danger hover:bg-danger-tint"
              title="Delete design"
              aria-label="Delete design"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowInspector((v) => !v)}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md shadow-edge bg-surface text-xs font-medium text-foreground hover:bg-surface-sunken"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{showInspector ? "Hide design" : "Customize layout"}</span>
          </button>

          <button
            type="button"
            onClick={() => handlePrint()}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md shadow-edge bg-surface text-xs font-medium text-foreground hover:bg-surface-sunken"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Print</span>
          </button>

          <button
            type="button"
            disabled={exportingPdf}
            onClick={() => void handleExportPdf()}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            {exportingPdf ? "Exporting…" : "Export PDF"}
          </button>

          {query.originSlug && (
            <button
              type="button"
              onClick={() => void handleUseInOpenBooks()}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-accent text-on-accent text-xs font-medium hover:bg-accent-hover"
            >
              <Check className="w-3.5 h-3.5" />
              Use in OpenBooks
            </button>
          )}
        </div>
      </header>

      {/* Main 3-Pane Studio */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Pane: Content & Data */}
        <aside className="w-[340px] shrink-0 border-r border-border bg-surface flex flex-col min-h-0">
          <div className="grid grid-cols-4 border-b border-border bg-surface-sunken p-1 gap-1">
            {(["details", "parties", "items", "payment"] as LeftTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setLeftTab(tab)}
                className={`py-1.5 rounded text-xs font-medium capitalize transition-colors ${
                  leftTab === tab
                    ? "bg-surface text-foreground shadow-xs border border-border"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
            {leftTab === "details" && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="studio-label">Document type</label>
                    <select
                      className="studio-input"
                      value={active.docType}
                      onChange={(e) =>
                        updateActive((d) => ({ ...d, docType: e.target.value as DocType }))
                      }
                    >
                      <option value="invoice">Invoice</option>
                      <option value="quote">Quote</option>
                      <option value="credit_note">Credit Note</option>
                    </select>
                  </div>
                  <div>
                    <label className="studio-label">Status</label>
                    <select
                      className="studio-input"
                      value={active.status}
                      onChange={(e) =>
                        updateActive((d) => ({ ...d, status: e.target.value as InvoiceStatus }))
                      }
                    >
                      <option value="draft">Draft</option>
                      <option value="issued">Issued</option>
                      <option value="sent">Sent</option>
                      <option value="paid">Paid</option>
                      <option value="overdue">Overdue</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="studio-label">Invoice number</label>
                    <input
                      className="studio-input font-mono"
                      value={active.invoiceNumber}
                      onChange={(e) =>
                        updateActive((d) => ({ ...d, invoiceNumber: e.target.value }))
                      }
                    />
                  </div>
                  <div>
                    <label className="studio-label">Currency</label>
                    <input
                      className="studio-input font-mono"
                      value={active.currency}
                      maxLength={3}
                      onChange={(e) =>
                        updateActive((d) => ({ ...d, currency: e.target.value.toUpperCase() }))
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="studio-label">Issue date</label>
                    <input
                      type="date"
                      className="studio-input font-mono"
                      value={active.issueDate}
                      onChange={(e) => updateActive((d) => ({ ...d, issueDate: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="studio-label">Due date</label>
                    <input
                      type="date"
                      className="studio-input font-mono"
                      value={active.dueDate}
                      onChange={(e) => updateActive((d) => ({ ...d, dueDate: e.target.value }))}
                    />
                  </div>
                </div>

                <div>
                  <label className="studio-label">Reference / PO</label>
                  <input
                    className="studio-input font-mono"
                    value={active.payment.reference}
                    onChange={(e) =>
                      updateActive((d) => ({
                        ...d,
                        payment: { ...d.payment, reference: e.target.value },
                      }))
                    }
                  />
                </div>

                <div>
                  <label className="studio-label">VAT exemption / legal note</label>
                  <input
                    className="studio-input"
                    value={active.vatExemptionNote}
                    onChange={(e) =>
                      updateActive((d) => ({ ...d, vatExemptionNote: e.target.value }))
                    }
                    placeholder="e.g. Reverse charge — Art. 196 EU VAT Directive"
                  />
                </div>

                <div>
                  <label className="studio-label">Footer notes</label>
                  <textarea
                    className="studio-input"
                    rows={3}
                    value={active.notes}
                    onChange={(e) => updateActive((d) => ({ ...d, notes: e.target.value }))}
                  />
                </div>
              </>
            )}

            {leftTab === "parties" && (
              <>
                <div className="space-y-2.5 pb-3 border-b border-border">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">From (Seller)</span>
                    <label className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-foreground cursor-pointer">
                      <Upload className="w-3 h-3" />
                      Upload logo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void uploadDesignLogo("seller", f);
                        }}
                      />
                    </label>
                  </div>
                  <input
                    className="studio-input"
                    placeholder="Company name"
                    value={active.seller.name}
                    onChange={(e) =>
                      updateActive((d) => ({ ...d, seller: { ...d.seller, name: e.target.value } }))
                    }
                  />
                  <textarea
                    className="studio-input"
                    rows={2}
                    placeholder="Address"
                    value={active.seller.address}
                    onChange={(e) =>
                      updateActive((d) => ({
                        ...d,
                        seller: { ...d.seller, address: e.target.value },
                      }))
                    }
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      className="studio-input"
                      placeholder="Email"
                      value={active.seller.email}
                      onChange={(e) =>
                        updateActive((d) => ({
                          ...d,
                          seller: { ...d.seller, email: e.target.value },
                        }))
                      }
                    />
                    <input
                      className="studio-input font-mono"
                      placeholder="VAT number"
                      value={active.seller.vatNumber ?? ""}
                      onChange={(e) =>
                        updateActive((d) => ({
                          ...d,
                          seller: { ...d.seller, vatNumber: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <input
                    className="studio-input font-mono"
                    placeholder="Registration / KVK"
                    value={active.seller.registrationNumber ?? ""}
                    onChange={(e) =>
                      updateActive((d) => ({
                        ...d,
                        seller: { ...d.seller, registrationNumber: e.target.value },
                      }))
                    }
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">Bill To (Client)</span>
                    <label className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-foreground cursor-pointer">
                      <Upload className="w-3 h-3" />
                      Client mark
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void uploadDesignLogo("client", f);
                        }}
                      />
                    </label>
                  </div>
                  <input
                    className="studio-input"
                    placeholder="Client company"
                    value={active.client.name}
                    onChange={(e) =>
                      updateActive((d) => ({ ...d, client: { ...d.client, name: e.target.value } }))
                    }
                  />
                  <input
                    className="studio-input"
                    placeholder="Contact person"
                    value={active.client.contactName ?? ""}
                    onChange={(e) =>
                      updateActive((d) => ({
                        ...d,
                        client: { ...d.client, contactName: e.target.value },
                      }))
                    }
                  />
                  <textarea
                    className="studio-input"
                    rows={2}
                    placeholder="Client address"
                    value={active.client.address}
                    onChange={(e) =>
                      updateActive((d) => ({
                        ...d,
                        client: { ...d.client, address: e.target.value },
                      }))
                    }
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      className="studio-input"
                      placeholder="Client email"
                      value={active.client.email}
                      onChange={(e) =>
                        updateActive((d) => ({
                          ...d,
                          client: { ...d.client, email: e.target.value },
                        }))
                      }
                    />
                    <input
                      className="studio-input font-mono"
                      placeholder="Client VAT"
                      value={active.client.vatNumber ?? ""}
                      onChange={(e) =>
                        updateActive((d) => ({
                          ...d,
                          client: { ...d.client, vatNumber: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>
              </>
            )}

            {leftTab === "items" && (
              <>
                <div className="space-y-2.5">
                  {active.lines.map((line, idx) => (
                    <div
                      key={line.id}
                      className="rounded-lg shadow-edge bg-surface-sunken p-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-faint">#{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => removeLine(line.id)}
                          className="text-faint hover:text-danger p-0.5"
                          aria-label={`Remove line ${idx + 1}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        className="studio-input font-medium"
                        placeholder="Description"
                        value={line.description}
                        onChange={(e) => updateLine(line.id, { description: e.target.value })}
                      />
                      <input
                        className="studio-input text-xs"
                        placeholder="Subtitle / scope note (optional)"
                        value={line.detail ?? ""}
                        onChange={(e) => updateLine(line.id, { detail: e.target.value })}
                      />
                      <div className="grid grid-cols-4 gap-1.5">
                        <div>
                          <label className="studio-label">Qty</label>
                          <input
                            type="number"
                            step="0.5"
                            className="studio-input font-mono"
                            value={line.quantity}
                            onChange={(e) =>
                              updateLine(line.id, { quantity: Number(e.target.value) || 0 })
                            }
                          />
                        </div>
                        <div>
                          <label className="studio-label">Unit</label>
                          <input
                            className="studio-input"
                            value={line.unit}
                            onChange={(e) => updateLine(line.id, { unit: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="studio-label">Price</label>
                          <input
                            type="number"
                            step="0.01"
                            className="studio-input font-mono"
                            value={(line.unitPriceCents / 100).toFixed(2)}
                            onChange={(e) =>
                              updateLine(line.id, {
                                unitPriceCents: Math.round((Number(e.target.value) || 0) * 100),
                              })
                            }
                          />
                        </div>
                        <div>
                          <label className="studio-label">VAT %</label>
                          <input
                            type="number"
                            className="studio-input font-mono"
                            value={line.vatRate}
                            onChange={(e) =>
                              updateLine(line.id, { vatRate: Number(e.target.value) || 0 })
                            }
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={addLine}
                  className="w-full py-2 rounded-md border border-dashed border-border text-xs font-medium text-foreground hover:bg-surface-sunken inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add line item
                </button>

                <div>
                  <label className="studio-label">Discount ({active.currency})</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="studio-input font-mono"
                    value={((active.discountCents ?? 0) / 100).toFixed(2)}
                    onChange={(e) =>
                      updateActive((d) => ({
                        ...d,
                        discountCents: Math.max(0, Math.round((Number(e.target.value) || 0) * 100)),
                      }))
                    }
                  />
                </div>

                {totals && (
                  <div className="rounded-lg shadow-edge bg-surface-sunken p-3 space-y-1 text-xs">
                    <div className="flex justify-between text-muted">
                      <span>Subtotal</span>
                      <span className="font-mono">
                        {formatMoney(totals.subtotalCents, active.currency)}
                      </span>
                    </div>
                    {totals.discountCents > 0 && (
                      <div className="flex justify-between text-muted">
                        <span>Discount</span>
                        <span className="font-mono">
                          -{formatMoney(totals.discountCents, active.currency)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-muted">
                      <span>VAT</span>
                      <span className="font-mono">
                        {formatMoney(totals.taxCents, active.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between font-semibold text-foreground pt-1 border-t border-border">
                      <span>Total</span>
                      <span className="font-mono">
                        {formatMoney(totals.totalCents, active.currency)}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}

            {leftTab === "payment" && (
              <>
                <div>
                  <label className="studio-label">Bank name</label>
                  <input
                    className="studio-input"
                    value={active.payment.bankName}
                    onChange={(e) =>
                      updateActive((d) => ({
                        ...d,
                        payment: { ...d.payment, bankName: e.target.value },
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="studio-label">IBAN / Account number</label>
                  <input
                    className="studio-input font-mono"
                    value={active.payment.iban}
                    onChange={(e) =>
                      updateActive((d) => ({
                        ...d,
                        payment: { ...d.payment, iban: e.target.value },
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="studio-label">BIC / SWIFT</label>
                  <input
                    className="studio-input font-mono"
                    value={active.payment.bic}
                    onChange={(e) =>
                      updateActive((d) => ({
                        ...d,
                        payment: { ...d.payment, bic: e.target.value },
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="studio-label">Custom QR URL / payload (optional)</label>
                  <input
                    className="studio-input font-mono"
                    value={active.payment.qrPayload}
                    onChange={(e) =>
                      updateActive((d) => ({
                        ...d,
                        payment: { ...d.payment, qrPayload: e.target.value },
                      }))
                    }
                    placeholder="Leave empty for automatic SEPA EPC QR"
                  />
                  <p className="text-[11px] text-faint mt-1">
                    When empty, OpenInvoice generates a scannable SEPA EPC069-12 QR code from your IBAN and total.
                  </p>
                </div>
              </>
            )}
          </div>
        </aside>

        {/* Center Pane: Live Paper Preview */}
        <main className="flex-1 bg-surface-sunken flex flex-col min-w-0 min-h-0">
          <div className="h-10 shrink-0 border-b border-border/60 px-4 flex items-center justify-between text-xs text-muted">
            <span className="font-mono">
              {active.paperSize} · {THEME_PRESETS.find((t) => t.id === active.themeId)?.name}
            </span>
            <div className="flex items-center gap-1">
              {(["fit", "75", "100"] as ZoomMode[]).map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZoom(z)}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                    zoom === z
                      ? "bg-surface text-foreground border border-border"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {z === "fit" ? "Fit" : `${z}%`}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-auto p-6 flex justify-center items-start">
            <div
              className="paper-shadow rounded-xs overflow-hidden shrink-0 transition-all duration-150"
              style={{
                width: `${Math.round(rawW * scale)}px`,
                height: `${Math.round(rawH * scale)}px`,
              }}
            >
              <iframe
                title="Invoice preview"
                srcDoc={previewHtml}
                className="border-0 block"
                style={{
                  width: `${rawW}px`,
                  height: `${rawH}px`,
                  transform: `scale(${scale})`,
                  transformOrigin: "top left",
                }}
                sandbox="allow-same-origin"
              />
            </div>
          </div>
        </main>

        {/* Right Pane: Design Inspector */}
        {showInspector && (
        <aside className="w-[280px] shrink-0 border-l border-border bg-surface overflow-y-auto p-3.5 space-y-5">
          <div>
            <h3 className="text-xs font-semibold text-foreground mb-2.5">Theme</h3>
            <div className="grid grid-cols-2 gap-2">
              {THEME_PRESETS.map((preset) => {
                const selected = active.themeId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      updateActive((d) => ({
                        ...d,
                        themeId: preset.id,
                        fontPair: preset.defaultFontPair,
                        accentColor: preset.defaultAccent,
                      }))
                    }
                    className={`p-1.5 rounded-lg text-left transition-colors ${
                      selected
                        ? "shadow-edge ring-1 ring-primary bg-surface-sunken"
                        : "shadow-edge hover:bg-surface-sunken/60"
                    }`}
                  >
                    <ThemeThumbnail themeId={preset.id} accent={active.accentColor} />
                    <div className="mt-1.5 text-[11px] font-medium text-foreground truncate">
                      {preset.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-foreground mb-2">Accent color</h3>
            <div className="flex items-center gap-1.5 flex-wrap">
              {ACCENT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Accent ${hex}`}
                  onClick={() => updateActive((d) => ({ ...d, accentColor: hex }))}
                  className={`w-6 h-6 rounded-md shadow-edge transition-transform ${
                    active.accentColor.toLowerCase() === hex.toLowerCase()
                      ? "ring-2 ring-primary scale-110"
                      : ""
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                aria-label="Custom accent color"
                value={active.accentColor}
                onChange={(e) => updateActive((d) => ({ ...d, accentColor: e.target.value }))}
                className="w-6 h-6 rounded border border-border cursor-pointer bg-transparent p-0"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="studio-label">Paper</label>
              <select
                className="studio-input"
                value={active.paperSize}
                onChange={(e) =>
                  updateActive((d) => ({ ...d, paperSize: e.target.value as PaperSize }))
                }
              >
                <option value="A4">A4</option>
                <option value="Letter">Letter</option>
              </select>
            </div>
            <div>
              <label className="studio-label">Density</label>
              <select
                className="studio-input"
                value={active.density}
                onChange={(e) =>
                  updateActive((d) => ({ ...d, density: e.target.value as Density }))
                }
              >
                <option value="comfortable">Comfortable</option>
                <option value="compact">Compact</option>
              </select>
            </div>
          </div>

          <div>
            <label className="studio-label">Typography</label>
            <div className="grid grid-cols-3 gap-1 bg-surface-sunken p-1 rounded-md shadow-edge">
              {(["sans", "mono", "serif"] as FontPair[]).map((fp) => (
                <button
                  key={fp}
                  type="button"
                  onClick={() => updateActive((d) => ({ ...d, fontPair: fp }))}
                  className={`py-1 rounded text-xs font-medium capitalize ${
                    active.fontPair === fp
                      ? "bg-surface text-foreground border border-border"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {fp}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-border">
            <h3 className="text-xs font-semibold text-foreground">Elements</h3>
            {(
              [
                ["showQr", "Payment QR code"],
                ["showClientLogo", "Client logo mark"],
                ["showTaxColumn", "VAT rate column"],
                ["showUnitColumn", "Unit column"],
                ["isTemplate", "Mark as reusable template"],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between py-1 text-xs text-foreground cursor-pointer"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(active[key])}
                  onChange={(e) => updateActive((d) => ({ ...d, [key]: e.target.checked }))}
                  className="rounded border-border accent-primary"
                />
              </label>
            ))}
          </div>
        </aside>
        )}
      </div>

      {showQuickInvoice && (
        <QuickInvoiceModal
          templates={templates.length > 0 ? templates : designs}
          recentClients={recentClients}
          nextNumber={nextInvoiceNum}
          onClose={() => setShowQuickInvoice(false)}
          onCreated={(created, exportPdf) => {
            setShowQuickInvoice(false);
            setDesigns((prev) => [created, ...prev]);
            setActiveId(created.id);
            setShowInspector(false);
            if (exportPdf) void handleExportPdf(created);
          }}
        />
      )}

      {showBrandModal && brand && (
        <BrandKitModal
          brand={brand}
          onClose={() => setShowBrandModal(false)}
          onSave={async (patch) => {
            const res = await fetch("/api/brand", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(patch),
            });
            if (res.ok) {
              const { brand: updated } = (await res.json()) as { brand: BrandProfile };
              setBrand(updated);
            }
          }}
          onUploadLogo={async (file) => {
            const form = new FormData();
            form.append("file", file);
            const res = await fetch("/api/brand/logo", { method: "POST", body: form });
            if (res.ok) {
              const { brand: updated } = (await res.json()) as { brand: BrandProfile };
              setBrand(updated);
            }
          }}
        />
      )}
    </div>
  );
}
