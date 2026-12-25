import type { CreatorPayoutRecord } from "./creatorMockData";

/** Escapes special PDF literal-string characters and keeps content 7-bit ASCII clean. */
function toPdfSafeAscii(value: string): string {
  const normalized = value
    .replace(/₹/g, "INR ")
    .replace(/[·•]/g, "-")
    .replace(/[—–]/g, "-")
    .replace(/✓/g, "OK")
    .replace(/[^\x20-\x7E]/g, " ");
  return normalized.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function formatPdfINR(paise: number): string {
  return `INR ${Math.round(paise / 100).toLocaleString("en-IN")}`;
}

/**
 * Generates a spec-compliant single-page PDF 1.4 Statutory Sec 194J TDS Receipt.
 */
export function buildTdsReceiptPdfBytes(pay: CreatorPayoutRecord): Uint8Array {
  const invoice = toPdfSafeAscii(pay.invoiceNumber);
  const brand = toPdfSafeAscii(pay.brandName);
  const campaign = toPdfSafeAscii(pay.campaignTitle);
  const stateLabel = toPdfSafeAscii(pay.state.replace(/_/g, " "));
  const etaLabel = toPdfSafeAscii(pay.etaLabel);
  const channel = toPdfSafeAscii(pay.payoutChannel);
  const grossStr = toPdfSafeAscii(formatPdfINR(pay.grossPaise));
  const tdsStr = toPdfSafeAscii(`- ${formatPdfINR(pay.tdsPaise)}`);
  const netStr = toPdfSafeAscii(formatPdfINR(pay.netPaise));
  const issuedDate = toPdfSafeAscii(new Date().toISOString().slice(0, 10));

  // A4: 595 x 842 pt
  const streamOps = [
    // Warm Verve Cream page fill (#FAF6EE)
    "0.980 0.965 0.933 rg 0 0 595 842 re f",
    // Outer card surface (#FFFDF9) with dark ink stroke (#1C1715)
    "0.999 0.992 0.976 rg 36 70 523 736 re f",
    "0.110 0.090 0.082 RG 1.5 w 36 70 523 736 re S",
    // Verve Burgundy header block (#881A20)
    "0.533 0.102 0.125 rg 36 708 523 98 re f",
    // Header text in Cream
    "BT /F2 22 Tf 0.980 0.965 0.933 rg 58 766 Td (VERVE PROTOCOL) Tj ET",
    "BT /F1 10 Tf 0.969 0.745 0.329 rg 58 746 Td (STATUTORY SEC 194J TDS RECEIPT & PAYOUT SUMMARY) Tj ET",
    "BT /F2 11 Tf 0.980 0.965 0.933 rg 58 724 Td (Invoice No: " + invoice + ") Tj ET",
    "BT /F2 10 Tf 0.969 0.745 0.329 rg 376 766 Td (STATUS: " + stateLabel + ") Tj ET",
    "BT /F1 9 Tf 0.980 0.965 0.933 rg 376 748 Td (Issued: " + issuedDate + ") Tj ET",
    // Creator & Deductor Details Box (#EFE8DA)
    "0.937 0.910 0.855 rg 58 528 479 156 re f",
    "0.110 0.090 0.082 RG 0.8 w 58 528 479 156 re S",
    "BT /F2 11 Tf 0.533 0.102 0.125 rg 74 662 Td (PARTY & COMPLIANCE METADATA) Tj ET",
    "BT /F1 10 Tf 0.271 0.243 0.231 rg 74 638 Td (Payee / Creator:) Tj ET",
    "BT /F2 10 Tf 0.110 0.090 0.082 rg 210 638 Td (Aarchi Bhabhor (@aarchicreates)) Tj ET",
    "BT /F1 10 Tf 0.271 0.243 0.231 rg 74 618 Td (PAN / Tax Rate:) Tj ET",
    "BT /F2 10 Tf 0.110 0.090 0.082 rg 210 618 Td (XXXXX4821K  |  Sec 194J @ 10% TDS) Tj ET",
    "BT /F1 10 Tf 0.271 0.243 0.231 rg 74 598 Td (Deductor / Brand:) Tj ET",
    "BT /F2 10 Tf 0.110 0.090 0.082 rg 210 598 Td (" + brand + ") Tj ET",
    "BT /F1 10 Tf 0.271 0.243 0.231 rg 74 578 Td (Campaign Brief:) Tj ET",
    "BT /F2 10 Tf 0.110 0.090 0.082 rg 210 578 Td (" + campaign + ") Tj ET",
    "BT /F1 10 Tf 0.271 0.243 0.231 rg 74 558 Td (Settlement Channel:) Tj ET",
    "BT /F2 10 Tf 0.110 0.090 0.082 rg 210 558 Td (" + channel + ") Tj ET",
    "BT /F1 10 Tf 0.271 0.243 0.231 rg 74 538 Td (Verification Note:) Tj ET",
    "BT /F1 10 Tf 0.090 0.188 0.125 rg 210 538 Td (" + etaLabel + ") Tj ET",
    // Financial Breakdown Heading
    "BT /F2 12 Tf 0.110 0.090 0.082 rg 58 492 Td (STATUTORY PAYOUT & TDS BREAKDOWN) Tj ET",
    "0.110 0.090 0.082 RG 1 w 58 482 m 537 482 l S",
    // Row 1: Gross Fee
    "BT /F1 11 Tf 0.271 0.243 0.231 rg 66 454 Td (Gross Escrowed Creator Fee) Tj ET",
    "BT /F2 11 Tf 0.110 0.090 0.082 rg 405 454 Td (" + grossStr + ") Tj ET",
    "0.886 0.847 0.780 RG 0.8 w 58 440 m 537 440 l S",
    // Row 2: Less 10% TDS
    "BT /F1 11 Tf 0.533 0.102 0.125 rg 66 416 Td (Less: Income Tax TDS Deducted @ 10% (Sec 194J)) Tj ET",
    "BT /F2 11 Tf 0.533 0.102 0.125 rg 405 416 Td (" + tdsStr + ") Tj ET",
    // Row 3: Highlighted Net Payable Banner (#173020)
    "0.090 0.188 0.125 rg 58 348 479 48 re f",
    "BT /F2 12 Tf 0.980 0.965 0.933 rg 74 368 Td (NET SETTLEMENT PAYABLE TO CREATOR) Tj ET",
    "BT /F2 14 Tf 0.969 0.745 0.329 rg 405 367 Td (" + netStr + ") Tj ET",
    // Attestation Footer
    "0.886 0.847 0.780 RG 0.8 w 58 140 m 537 140 l S",
    "BT /F1 9 Tf 0.463 0.431 0.416 rg 58 120 Td (Form 16A reconciliation record generated electronically by Verve Escrow & Autonomous Compliance Engine.) Tj ET",
    "BT /F1 9 Tf 0.463 0.431 0.416 rg 58 104 Td (This receipt reflects contracted escrow amounts and 10% statutory withholding under Section 194J.) Tj ET"
  ].join("\n");

  const encoder = new TextEncoder();
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
    `6 0 obj\n<< /Length ${encoder.encode(streamOps).length} >>\nstream\n${streamOps}\nendstream\nendobj\n`
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];

  for (const obj of objects) {
    offsets.push(encoder.encode(pdf).length);
    pdf += obj;
  }

  const xrefOffset = encoder.encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return encoder.encode(pdf);
}

/** Triggers a real browser download of the Sec 194J TDS Receipt as a `.pdf` file. */
export function downloadTdsReceiptPdf(pay: CreatorPayoutRecord): string {
  const bytes = buildTdsReceiptPdfBytes(pay);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const filename = `${pay.invoiceNumber}-TDS-Receipt.pdf`;
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
