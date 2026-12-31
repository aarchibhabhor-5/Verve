import PDFDocument from "pdfkit";
import { formatINR } from "@verve/shared";
import type { AuditTrailEntrySubdoc, VerificationLogSubdoc } from "../models";

export interface InvoicePdfInput {
  invoiceNumber: string;
  invoiceStatus: string;
  issuedAt: Date;
  brandName: string;
  brandSlug: string;
  creatorName: string;
  creatorHandle?: string;
  creatorPanMasked?: string;
  campaignTitle: string;
  campaignCode: string;
  compensationType: string;
  baseAmountPaise: number;
  clickBonusPaise: number;
  verifiedClicks: number;
  cpcRatePaise: number;
  grossTotalPaise: number;
  tdsRate: number;
  tdsAmountPaise: number;
  netPayablePaise: number;
  verificationLogs: VerificationLogSubdoc[];
  auditTrail: AuditTrailEntrySubdoc[];
}

/** Generates a valid A4 PDF 1.4 invoice & Sec 194J TDS certificate with campaign audit trail via pdfkit. */
export async function buildInvoicePdfBuffer(input: InvoicePdfInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 48,
      pdfVersion: "1.4",
      info: {
        Title: `Verve Invoice ${input.invoiceNumber}`,
        Author: "Verve Escrow & Compliance",
        Subject: `Sec 194J Tax Deduction Receipt (${input.campaignCode})`
      }
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer | Uint8Array) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Header banner
    doc.fontSize(18).fillColor("#5E1015").text("VERVE — ESCROW SETTLEMENT & SEC 194J CERTIFICATE");
    doc.moveDown(0.3);
    doc
      .fontSize(10)
      .fillColor("#453E3B")
      .text(
        `Invoice: ${input.invoiceNumber}   |   Status: ${input.invoiceStatus}   |   Issued: ${input.issuedAt
          .toISOString()
          .slice(0, 10)}`
      );
    doc.moveDown(0.8);

    // Parties & Campaign
    doc.fontSize(12).fillColor("#1C1715").text("Parties & Contract Summary", { underline: true });
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor("#1C1715");
    doc.text(`Brand Organization: ${input.brandName} (${input.brandSlug})`);
    doc.text(
      `Creator: ${input.creatorName}${input.creatorHandle ? ` (${input.creatorHandle})` : ""}${
        input.creatorPanMasked ? `   |   PAN: ${input.creatorPanMasked}` : ""
      }`
    );
    doc.text(
      `Campaign: ${input.campaignTitle} (${input.campaignCode})   |   Model: ${input.compensationType}`
    );
    doc.moveDown(0.8);

    // Financial & TDS Breakdown
    doc.fontSize(12).fillColor("#1C1715").text("Compensation & Tax Breakdown (Illustrative Sec 194J)", {
      underline: true
    });
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor("#1C1715");
    doc.text(`Base Contract Fee: ${formatINR(input.baseAmountPaise)}`);
    doc.text(
      `Click Bonus (${input.verifiedClicks} verified clicks @ ${formatINR(
        input.cpcRatePaise
      )}/click): ${formatINR(input.clickBonusPaise)}`
    );
    doc.text(`Gross Total Payable: ${formatINR(input.grossTotalPaise)}`);
    doc.text(
      `Less TDS Deduction (${Math.round(input.tdsRate * 100)}% Sec 194J illustrative): -${formatINR(
        input.tdsAmountPaise
      )}`
    );
    doc.moveDown(0.2);
    doc.fontSize(12).fillColor("#173020").text(`Net Settled Payout: ${formatINR(input.netPayablePaise)}`);
    doc.moveDown(0.8);

    // Campaign Audit Log
    doc.fontSize(12).fillColor("#1C1715").text("Campaign Audit Log & Verification Days", {
      underline: true
    });
    doc.moveDown(0.3);
    doc.fontSize(9).fillColor("#453E3B");

    const recentAudit = input.auditTrail.slice(-15);
    if (recentAudit.length === 0) {
      doc.text("No audit transitions recorded.");
    } else {
      for (const entry of recentAudit) {
        const atStr = new Date(entry.at).toISOString();
        const transition = entry.fromStatus
          ? `${entry.fromStatus} -> ${entry.toStatus}`
          : entry.toStatus;
        doc.text(`[${atStr}] ${transition}: ${entry.detail}`);
      }
    }

    doc.moveDown(0.5);
    const recentLogs = input.verificationLogs.slice(-32);
    if (recentLogs.length > 0) {
      doc.fontSize(10).fillColor("#1C1715").text("Verification Checks:");
      doc.fontSize(9).fillColor("#453E3B");
      for (const log of recentLogs) {
        const atStr = new Date(log.checkedAt).toISOString();
        doc.text(
          `Day ${log.dayNumber} [${atStr}] — ${log.outcome} (HTTP ${log.httpStatus}, captionMatched=${log.captionMatched}): ${log.detail}`
        );
      }
    }

    doc.end();
  });
}
