import { useState } from "react";
import { Upload, X } from "lucide-react";
import type { BrandProfile } from "../../shared/types";

interface BrandKitModalProps {
  brand: BrandProfile;
  onClose: () => void;
  onSave: (patch: Partial<BrandProfile>) => Promise<void>;
  onUploadLogo: (file: File) => Promise<void>;
}

export function BrandKitModal({ brand, onClose, onSave, onUploadLogo }: BrandKitModalProps) {
  const [form, setForm] = useState<BrandProfile>(brand);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/25 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Workspace Brand Kit"
    >
      <div className="w-full max-w-lg rounded-lg bg-surface shadow-float overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div>
            <h2 className="text-[15px] font-semibold text-foreground">Workspace brand kit</h2>
            <p className="text-xs text-muted">Defaults applied to every new invoice design</p>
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

        <div className="p-4 space-y-3 max-h-[70vh] overflow-y-auto">
          <div className="flex items-center gap-3">
            {form.logoUrl ? (
              <img
                src={form.logoUrl}
                alt="Brand logo"
                className="h-10 w-24 object-contain rounded border border-border bg-surface-sunken p-1"
              />
            ) : (
              <div className="h-10 w-24 rounded border border-dashed border-border bg-surface-sunken flex items-center justify-center text-xs text-faint">
                No logo
              </div>
            )}
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md shadow-edge bg-surface text-xs font-medium text-foreground hover:bg-surface-sunken cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Upload logo
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void onUploadLogo(f);
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="studio-label">Company name</label>
              <input
                className="studio-input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Skroll Studio"
              />
            </div>
            <div>
              <label className="studio-label">Billing email</label>
              <input
                className="studio-input"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="billing@studio.com"
              />
            </div>
          </div>

          <div>
            <label className="studio-label">Address</label>
            <textarea
              className="studio-input"
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Street, postal code, city, country"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="studio-label">VAT number</label>
              <input
                className="studio-input font-mono"
                value={form.vatNumber}
                onChange={(e) => setForm({ ...form, vatNumber: e.target.value })}
              />
            </div>
            <div>
              <label className="studio-label">Registration / KVK</label>
              <input
                className="studio-input font-mono"
                value={form.registrationNumber}
                onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="studio-label">Default IBAN</label>
              <input
                className="studio-input font-mono"
                value={form.iban}
                onChange={(e) => setForm({ ...form, iban: e.target.value })}
              />
            </div>
            <div>
              <label className="studio-label">BIC</label>
              <input
                className="studio-input font-mono"
                value={form.bic}
                onChange={(e) => setForm({ ...form, bic: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="studio-label">Bank name</label>
              <input
                className="studio-input"
                value={form.bankName}
                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
              />
            </div>
            <div>
              <label className="studio-label">Default currency</label>
              <input
                className="studio-input font-mono"
                value={form.defaultCurrency}
                onChange={(e) => setForm({ ...form, defaultCurrency: e.target.value.toUpperCase() })}
                maxLength={3}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-border bg-surface-sunken">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md shadow-edge bg-surface text-xs font-medium text-foreground hover:bg-surface-sunken"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="px-3.5 py-1.5 rounded-md bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save brand kit"}
          </button>
        </div>
      </div>
    </div>
  );
}
