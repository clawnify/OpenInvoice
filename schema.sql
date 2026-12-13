-- OpenInvoice schema (SQLite / D1)
-- Single schema file at root; no migrations/ folder.

CREATE TABLE IF NOT EXISTS brand_profiles (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  tagline TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  vat_number TEXT NOT NULL DEFAULT '',
  registration_number TEXT NOT NULL DEFAULT '',
  iban TEXT NOT NULL DEFAULT '',
  bic TEXT NOT NULL DEFAULT '',
  bank_name TEXT NOT NULL DEFAULT '',
  logo_key TEXT,
  default_theme_id TEXT NOT NULL DEFAULT 'swiss-minimal',
  default_accent TEXT NOT NULL DEFAULT '#DF3656',
  default_currency TEXT NOT NULL DEFAULT 'EUR',
  default_payment_terms TEXT NOT NULL DEFAULT 'Payment due within 14 days. Please include the invoice number as reference.',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_brand_profiles_org ON brand_profiles(org_id);

CREATE TABLE IF NOT EXISTS invoice_designs (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  title TEXT NOT NULL,
  is_template INTEGER NOT NULL DEFAULT 0,
  theme_id TEXT NOT NULL DEFAULT 'swiss-minimal',
  paper_size TEXT NOT NULL DEFAULT 'A4',
  accent_color TEXT NOT NULL DEFAULT '#DF3656',
  font_pair TEXT NOT NULL DEFAULT 'sans',
  density TEXT NOT NULL DEFAULT 'comfortable',
  show_qr INTEGER NOT NULL DEFAULT 1,
  show_client_logo INTEGER NOT NULL DEFAULT 1,
  show_tax_column INTEGER NOT NULL DEFAULT 1,
  show_unit_column INTEGER NOT NULL DEFAULT 1,
  doc_type TEXT NOT NULL DEFAULT 'invoice',
  invoice_number TEXT NOT NULL DEFAULT 'INV-2026-0001',
  issue_date TEXT NOT NULL DEFAULT '',
  due_date TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'EUR',
  status TEXT NOT NULL DEFAULT 'draft',
  discount_cents INTEGER NOT NULL DEFAULT 0,
  seller_json TEXT NOT NULL DEFAULT '{}',
  client_json TEXT NOT NULL DEFAULT '{}',
  lines_json TEXT NOT NULL DEFAULT '[]',
  payment_json TEXT NOT NULL DEFAULT '{}',
  notes TEXT NOT NULL DEFAULT '',
  vat_exemption_note TEXT NOT NULL DEFAULT '',
  seller_logo_key TEXT,
  client_logo_key TEXT,
  source_app_slug TEXT,
  source_invoice_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_invoice_designs_org ON invoice_designs(org_id, updated_at DESC);
