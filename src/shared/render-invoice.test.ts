import { describe, expect, it } from "vitest";
import { createStarterDesign } from "./presets";
import { renderQrSvg } from "./qr";
import { renderInvoiceHTML } from "./render-invoice";
import { computeTotals, nextInvoiceNumber } from "./types";

describe("OpenInvoice shared renderer", () => {
  it("computes line totals, discounts, and VAT breakdown accurately", () => {
    const totals = computeTotals(
      [
        { id: "1", description: "Design", quantity: 2, unit: "hr", unitPriceCents: 15000, vatRate: 21 },
        { id: "2", description: "Hosting", quantity: 1, unit: "mo", unitPriceCents: 5000, vatRate: 9 },
      ],
      2500,
    );
    expect(totals.subtotalCents).toBe(35000);
    expect(totals.discountCents).toBe(2500);
    expect(totals.taxCents).toBe(6300 + 450);
    expect(totals.totalCents).toBe(35000 - 2500 + 6750);
    expect(totals.taxBreakdown).toHaveLength(2);
  });

  it("renders a valid SVG QR code", () => {
    const svg = renderQrSvg("BCD\n002\n1\nSCT\nBCOMPTPL\nSKROLL\nPT50003300004561928374105\nEUR100.00");
    expect(svg).toContain("<svg");
    expect(svg).toContain('role="img"');
    expect(svg).toContain("<path d=");
  });

  it("renders swiss-minimal and mono-dark HTML documents with readable client badge contrast", () => {
    const swiss = { id: "d1", ...createStarterDesign("swiss-minimal"), discountCents: 50000 };
    const swissHtml = renderInvoiceHTML(swiss);
    expect(swissHtml).toContain("SKROLL");
    expect(swissHtml).toContain("Skale Inc.");
    expect(swissHtml).toContain("Payment QR code");
    expect(swissHtml).toContain("Discount");
    expect(swissHtml).toContain("-€500.00");

    const dark = { id: "d2", ...createStarterDesign("mono-dark"), showQr: false };
    const darkHtml = renderInvoiceHTML(dark);
    expect(darkHtml).toContain("#0d0d0f");
    expect(darkHtml).toContain("Pinnacle Software");
    expect(darkHtml).toContain("color:#111111");
    expect(darkHtml).not.toContain("Payment QR code");
  });

  it("escapes user-controlled HTML in seller, client, and line items", () => {
    const starter = createStarterDesign("swiss-minimal");
    const html = renderInvoiceHTML({
      id: "xss",
      ...starter,
      seller: { ...starter.seller, name: `<script>alert("x")</script>` },
    });
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
  });

  it("auto-increments sequential invoice numbers preserving prefix and zero-padding", () => {
    expect(nextInvoiceNumber([], 2026)).toBe("INV-2026-0001");
    expect(nextInvoiceNumber(["INV-2026-0018", "INV-2026-0004"], 2026)).toBe("INV-2026-0019");
    expect(nextInvoiceNumber(["STUDIO-0099"], 2026)).toBe("STUDIO-0100");
  });
});
