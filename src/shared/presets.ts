import type { InvoiceDesign, ThemeId } from "./types";

export interface ThemePresetMeta {
  id: ThemeId;
  name: string;
  tagline: string;
  defaultAccent: string;
  defaultFontPair: "sans" | "mono" | "serif";
}

export const THEME_PRESETS: ThemePresetMeta[] = [
  {
    id: "swiss-minimal",
    name: "Swiss Minimal",
    tagline: "Crisp white paper, centered mark, hairline rules, SEPA QR",
    defaultAccent: "#DF3656",
    defaultFontPair: "sans",
  },
  {
    id: "mono-dark",
    name: "Monospace Dark",
    tagline: "Obsidian paper, tabular monospace figures, bold total",
    defaultAccent: "#F4F4F5",
    defaultFontPair: "mono",
  },
  {
    id: "editorial-warm",
    name: "Editorial Warm",
    tagline: "Ivory paper, serif display heading, refined studio tone",
    defaultAccent: "#B45309",
    defaultFontPair: "serif",
  },
  {
    id: "studio-grid",
    name: "Studio Grid",
    tagline: "Boxed metadata strip, structured 12-col layout",
    defaultAccent: "#2563EB",
    defaultFontPair: "sans",
  },
];

export function createStarterDesign(
  themeId: ThemeId = "swiss-minimal",
  overrides?: Partial<InvoiceDesign>,
): Omit<InvoiceDesign, "id"> {
  const today = new Date().toISOString().slice(0, 10);
  const due = new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10);

  if (themeId === "mono-dark") {
    return {
      title: "Pinnacle Software — Engineering Retainer",
      isTemplate: false,
      themeId: "mono-dark",
      paperSize: "A4",
      accentColor: "#F4F4F5",
      fontPair: "mono",
      density: "comfortable",
      showQr: true,
      showClientLogo: true,
      showTaxColumn: false,
      showUnitColumn: false,
      docType: "invoice",
      invoiceNumber: "INV-2026-0142",
      issueDate: today,
      dueDate: due,
      currency: "USD",
      status: "issued",
      seller: {
        name: "Lowell Studio Inc.",
        address: "548 Market Street\nSan Francisco, CA 94104\nUnited States",
        email: "billing@lowell.studio",
        website: "lowell.studio",
        vatNumber: "US-94-3829104",
      },
      client: {
        name: "Pinnacle Software",
        contactName: "John Mary",
        address: "100 Congress Ave\nAustin, TX 78701\nUnited States",
        email: "ap@pinnaclesoft.com",
      },
      lines: [
        {
          id: "l1",
          description: "Engineering",
          detail: "Web app, API, and infrastructure · 120 hours",
          quantity: 120,
          unit: "hr",
          unitPriceCents: 15000,
          vatRate: 0,
        },
        {
          id: "l2",
          description: "Product design",
          detail: "Design system and key flows · 160 hours",
          quantity: 160,
          unit: "hr",
          unitPriceCents: 14000,
          vatRate: 0,
        },
        {
          id: "l3",
          description: "QA & testing",
          detail: "Regression and device testing · 80 hours",
          quantity: 80,
          unit: "hr",
          unitPriceCents: 11000,
          vatRate: 0,
        },
        {
          id: "l4",
          description: "Project management",
          detail: "Weekly reviews and planning · 40 hours",
          quantity: 40,
          unit: "hr",
          unitPriceCents: 12000,
          vatRate: 0,
        },
      ],
      payment: {
        iban: "US89CHAS00000042819",
        bic: "CHASUS33",
        bankName: "JPMorgan Chase",
        reference: "INV-2026-0142",
        qrPayload: "",
      },
      notes: "Thank you for building with us.\nPayment is due within 14 days of the issue date.",
      vatExemptionNote: "",
      ...overrides,
    };
  }

  return {
    title: "Skroll Studio — Storyboard Design",
    isTemplate: false,
    themeId,
    paperSize: "A4",
    accentColor: THEME_PRESETS.find((t) => t.id === themeId)?.defaultAccent ?? "#DF3656",
    fontPair: THEME_PRESETS.find((t) => t.id === themeId)?.defaultFontPair ?? "sans",
    density: "comfortable",
    showQr: true,
    showClientLogo: true,
    showTaxColumn: true,
    showUnitColumn: false,
    docType: "invoice",
    invoiceNumber: "INV-2026-0018",
    issueDate: today,
    dueDate: due,
    currency: "EUR",
    status: "issued",
    seller: {
      name: "SKROLL",
      address: "Caminho Santo António 45\n9020-161 Funchal, Portugal",
      email: "hello@skroll.studio",
      website: "skroll.studio",
      vatNumber: "PT517481092",
      registrationNumber: "517481092",
    },
    client: {
      name: "Skale Inc.",
      contactName: "Andrey",
      address: "701 S Miami Ave, Suite 410\nMiami, FL 33131, United States",
      email: "finance@skale.so",
      vatNumber: "US-88-1920411",
    },
    lines: [
      {
        id: "l1",
        description: "Launch Film — Storyboard & Art Direction",
        detail: "30s product launch storyboard, styleframes, and motion direction",
        quantity: 1,
        unit: "project",
        unitPriceCents: 420000,
        vatRate: 0,
      },
      {
        id: "l2",
        description: "3D UI Motion Pack",
        detail: "6 reusable high-frame-rate product UI sequences",
        quantity: 1,
        unit: "pack",
        unitPriceCents: 180000,
        vatRate: 0,
      },
    ],
    payment: {
      iban: "PT50003300004561928374105",
      bic: "BCOMPTPL",
      bankName: "Millennium BCP",
      reference: "INV-2026-0018",
      qrPayload: "",
    },
    notes: "Please include the invoice reference on your transfer.",
    vatExemptionNote: "VAT exemption — Art. 6.º n.º 6 a) CIVA (B2B Export / Reverse Charge)",
    ...overrides,
  };
}
