import { useMemo, useState } from "react";
import { Download, Plus, Trash2, X } from "lucide-react";
import { renderInvoiceHTML } from "../../shared/render-invoice";
import {
  computeTotals,
  formatMoney,
  type InvoiceDesign,
  type InvoiceLine,
  type PartyInfo,
} from "../../shared/types";

interface QuickInvoiceModalProps {
  templates: InvoiceDesign[];
  recentClients: PartyInfo[];
  nextNumber: string;
  onClose: () => void;
  onCreated: (design: InvoiceDesign, exportPdf: boolean) => void;
}

export function QuickInvoiceModal({
  templates,
  recentClients,
  nextNumber,
  onClose,
  onCreated,
}: QuickInvoiceModalProps) {
  const defaultTemplate = templates[0];
  const today = new Date().toISOString().slice(0, 10);
  const due = new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10);

  const [templateId, setTemplateId] = useState(defaultTemplate.id);
  const [invoiceNumber, setInvoiceNumber] = useState(nextNumber);
  const [issueDate, setIssueDate] = useState(today);
  const [dueDate, setDueDate] = useState(due);
  const [client, setClient] = useState<PartyInfo>(
    recentClients[0] ?? { name: "", contactName: "", address: "", email: "", vatNumber: "" },
  );
  const [lines, setLines] = useState<InvoiceLine[]>([
    {
      id: "q1",
      description: "",
      detail: "",
      quantity: 1,
      unit: "project",
      unitPriceCents: 100000,
      vatRate: 21,
    },
  ]);
  const [discountCents, setDiscountCents] = useState(0);
  const [notes, setNotes] = useState(defaultTemplate.notes);
  const [submitting, setSubmitting] = useState(false);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === templateId) ?? defaultTemplate,
    [templates, templateId, defaultTemplate],
  );

  const draftDesign: InvoiceDesign = useMemo(
    () => ({
      ...selectedTemplate,
      id: "draft-preview",
      isTemplate: false,
      title: `${client.name || "Client"} — ${invoiceNumber}`,
      invoiceNumber,
      issueDate,
      dueDate,
      status: "draft",
      discountCents,
      client,
      lines,
      payment: { ...selectedTemplate.payment, reference: invoiceNumber },
      notes,
    }),
    [selectedTemplate, invoiceNumber, issueDate, dueDate, discountCents, client, lines, notes],
  );

  const previewHtml = useMemo(
    () => renderInvoiceHTML(draftDesign, { forPreview: true }),
    [draftDesign],
  );
  const totals = useMemo(() => computeTotals(lines, discountCents), [lines, discountCents]);

  const rawW = selectedTemplate.paperSize === "Letter" ? 816 : 794;
  const rawH = selectedTemplate.paperSize === "Letter" ? 1056 : 1123;
  const scale = 0.56;

  async function submit(exportPdf: boolean) {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/templates/${selectedTemplate.id}/create-invoice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceNumber,
          issueDate,
          dueDate,
          discountCents,
          client,
          lines,
          notes,
          status: exportPdf ? "issued" : "draft",
        }),
      });
      if (!res.ok) return;
      const { design } = (await res.json()) as { design: InvoiceDesign };
      onCreated(design, exportPdf);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="New Invoice from Template"
    >
      <div className="w-full max-w-6xl h-[88vh] rounded-lg bg-surface shadow-float flex flex-col overflow-hidden">
        <div className="h-12 shrink-0 px-4 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-foreground">New invoice from template</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-muted hover:text-foreground hover:bg-surface-sunken"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Focused Form */}
          <div className="w-[460px] shrink-0 border-r border-border overflow-y-auto p-4 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="studio-label">Template</label>
                <select
                  className="studio-input"
                  value={templateId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setTemplateId(nextId);
                    const found = templates.find((t) => t.id === nextId);
                    if (found) setNotes(found.notes);
                  }}
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="studio-label">Invoice number</label>
                <input
                  className="studio-input font-mono"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="studio-label">Issue date</label>
                <input
                  type="date"
                  className="studio-input font-mono"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                />
              </div>
              <div>
                <label className="studio-label">Due date</label>
                <input
                  type="date"
                  className="studio-input font-mono"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">Bill To</span>
                {recentClients.length > 0 && (
                  <select
                    aria-label="Pick a recent client"
                    defaultValue=""
                    onChange={(e) => {
                      const picked = recentClients.find((c) => c.name === e.target.value);
                      if (picked) setClient(picked);
                    }}
                    className="h-7 rounded-md shadow-edge bg-surface px-2 text-[11px] text-muted focus:outline-none"
                  >
                    <option value="">Recent clients…</option>
                    {recentClients.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  className="studio-input"
                  placeholder="Client company"
                  value={client.name}
                  onChange={(e) => setClient({ ...client, name: e.target.value })}
                />
                <input
                  className="studio-input"
                  placeholder="Client email"
                  value={client.email}
                  onChange={(e) => setClient({ ...client, email: e.target.value })}
                />
              </div>
              <textarea
                className="studio-input"
                rows={2}
                placeholder="Client address"
                value={client.address}
                onChange={(e) => setClient({ ...client, address: e.target.value })}
              />
            </div>

            <div className="space-y-2 pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">Line items</span>
                <button
                  type="button"
                  onClick={() =>
                    setLines((prev) => [
                      ...prev,
                      {
                        id: `q-${Date.now()}`,
                        description: "",
                        detail: "",
                        quantity: 1,
                        unit: "unit",
                        unitPriceCents: 0,
                        vatRate: 21,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-foreground hover:text-accent"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add line
                </button>
              </div>
              {lines.map((line, idx) => (
                <div
                  key={line.id}
                  className="rounded-lg shadow-edge bg-surface-sunken p-2.5 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      className="studio-input font-medium"
                      placeholder={`Item #${idx + 1} description`}
                      value={line.description}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l) => (l.id === line.id ? { ...l, description: e.target.value } : l)),
                        )
                      }
                    />
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setLines((prev) => prev.filter((l) => l.id !== line.id))}
                        className="p-1 text-faint hover:text-danger"
                        aria-label="Remove line"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="studio-label">Qty</label>
                      <input
                        type="number"
                        step="0.5"
                        className="studio-input font-mono"
                        value={line.quantity}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l) =>
                              l.id === line.id ? { ...l, quantity: Number(e.target.value) || 0 } : l,
                            ),
                          )
                        }
                      />
                    </div>
                    <div>
                      <label className="studio-label">Price ({selectedTemplate.currency})</label>
                      <input
                        type="number"
                        step="0.01"
                        className="studio-input font-mono"
                        value={(line.unitPriceCents / 100).toFixed(2)}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l) =>
                              l.id === line.id
                                ? { ...l, unitPriceCents: Math.round((Number(e.target.value) || 0) * 100) }
                                : l,
                            ),
                          )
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
                          setLines((prev) =>
                            prev.map((l) =>
                              l.id === line.id ? { ...l, vatRate: Number(e.target.value) || 0 } : l,
                            ),
                          )
                        }
                      />
                    </div>
                  </div>
                </div>
              ))}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="studio-label">Discount ({selectedTemplate.currency})</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="studio-input font-mono"
                    value={(discountCents / 100).toFixed(2)}
                    onChange={(e) =>
                      setDiscountCents(Math.max(0, Math.round((Number(e.target.value) || 0) * 100)))
                    }
                  />
                </div>
                <div className="flex flex-col justify-end text-right">
                  <span className="text-[11px] text-muted">Total</span>
                  <span className="text-base font-semibold font-mono text-foreground">
                    {formatMoney(totals.totalCents, selectedTemplate.currency)}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label className="studio-label">Notes</label>
              <textarea
                className="studio-input"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          {/* Clean Live Preview */}
          <div className="flex-1 bg-surface-sunken overflow-auto p-6 flex justify-center items-start">
            <div
              className="paper-shadow rounded-xs overflow-hidden shrink-0"
              style={{
                width: `${Math.round(rawW * scale)}px`,
                height: `${Math.round(rawH * scale)}px`,
              }}
            >
              <iframe
                title="New invoice preview"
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
        </div>

        <div className="h-14 shrink-0 px-4 border-t border-border bg-surface-sunken flex items-center justify-between">
          <span className="text-xs text-muted">
            Your template stays untouched — this creates a new invoice document.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-md shadow-edge bg-surface text-xs font-medium text-foreground hover:bg-surface-sunken"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submit(false)}
              className="px-3 py-1.5 rounded-md shadow-edge bg-surface text-xs font-medium text-foreground hover:bg-surface-sunken disabled:opacity-50"
            >
              Save draft
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submit(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              {submitting ? "Creating…" : "Create & Export PDF"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
