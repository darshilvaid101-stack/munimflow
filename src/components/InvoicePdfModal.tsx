"use client";

import { useEffect, useState } from "react";
import type { BusinessProfile, Invoice, Party } from "@/lib/types";
import { amountToIndianWords } from "@/lib/numToWords";

interface InvoicePdfModalProps {
  invoice: Invoice | null;
  seller: BusinessProfile;
  party?: Party;
  onClose: () => void;
}

function fmt(n: number): string {
  return n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatPaymentLabel(inv: Invoice): string {
  if (inv.type === "CREDIT_NOTE" || inv.status === "CREDITED") return "Credited";
  if (inv.status === "PAID") return "Paid via UPI";
  if (inv.paymentMode === "COD") return "Cash on Delivery";
  return "Credit";
}

function formatDocNumber(inv: Invoice): string {
  if (inv.invoiceNumber.startsWith("MF-") || inv.invoiceNumber.startsWith("CN-")) {
    return inv.invoiceNumber;
  }
  const numPart = inv.invoiceNumber.replace(/\D/g, "").padStart(4, "0");
  return inv.type === "CREDIT_NOTE" ? `CN-2026-${numPart}` : `MF-2026-${numPart}`;
}

export function InvoicePdfModal({
  invoice,
  seller,
  party,
  onClose,
}: InvoicePdfModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [downloading, setDownloading] = useState(false);

  const isCreditNote = invoice?.type === "CREDIT_NOTE";
  const roundedTotal = invoice ? Math.round(invoice.grandTotal) : 0;
  const roundOff = invoice ? Math.round((roundedTotal - invoice.grandTotal) * 100) / 100 : 0;
  const docNumber = invoice ? formatDocNumber(invoice) : "";

  const upiLink = invoice
    ? `upi://pay?pa=${encodeURIComponent(seller.upiVpa || "firm@upi")}&pn=${encodeURIComponent(
        seller.name
      )}&am=${roundedTotal}&tn=${encodeURIComponent(docNumber)}`
    : "";

  useEffect(() => {
    if (!invoice || isCreditNote || !upiLink) {
      setQrDataUrl("");
      return;
    }
    let active = true;
    import("qrcode")
      .then((QRCode) =>
        QRCode.toDataURL(upiLink, { width: 160, margin: 1 })
      )
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [invoice, isCreditNote, upiLink]);

  if (!invoice) return null;

  const isInterState = invoice.totalIgst > 0;
  const words = amountToIndianWords(roundedTotal);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const { default: jsPDF } = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");

      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

      doc.setFontSize(16);
      doc.setFont("helvetica", "bold");
      doc.text(seller.name, 14, 18);

      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text(
        `${seller.city || "India"} | GSTIN: ${seller.gstin || "N/A"} | State Code: ${seller.stateCode}`,
        14,
        24
      );
      doc.text(`UPI VPA: ${seller.upiVpa || "N/A"}`, 14, 29);

      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.text(isCreditNote ? "CREDIT NOTE (SALES RETURN)" : "TAX INVOICE", 196, 18, {
        align: "right",
      });
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text(`Doc No: ${docNumber}`, 196, 24, { align: "right" });
      doc.text(`Date: ${invoice.date}`, 196, 29, { align: "right" });
      doc.text(`Mode: ${formatPaymentLabel(invoice)}`, 196, 34, { align: "right" });

      doc.setDrawColor(200);
      doc.line(14, 38, 196, 38);

      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.text("BILL TO:", 14, 45);
      doc.setFont("helvetica", "normal");
      doc.text(invoice.partyName, 14, 50);
      doc.text(
        `GSTIN: ${invoice.partyGstin || "Unregistered"} | State Code: ${invoice.partyStateCode}`,
        14,
        55
      );
      doc.text(
        `City: ${party?.city || "-"} | Phone: ${party?.phone || "-"}`,
        14,
        60
      );

      autoTable(doc, {
        startY: 66,
        head: [
          ["#", "Description", "HSN/SAC", "Qty & Unit", "Rate (Rs)", "Disc %", "Taxable", "GST %", "Total (Rs)"],
        ],
        body: invoice.lines.map((l, idx) => [
          String(idx + 1),
          l.skuName,
          l.hsn,
          `${l.qty} ${l.unit}`,
          fmt(l.unitPrice),
          `${l.discountPct}%`,
          fmt(l.taxableValue),
          `${l.gstPct}%`,
          fmt(l.lineTotal),
        ]),
        styles: { fontSize: 8, cellPadding: 2.5 },
        headStyles: { fillColor: [17, 24, 39], textColor: [255, 255, 255] },
      });

      const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 120;
      const summaryY = finalY + 8;

      doc.setFontSize(9);
      doc.text(`Taxable Subtotal: Rs ${fmt(invoice.totalTaxableValue)}`, 196, summaryY, {
        align: "right",
      });
      if (isInterState) {
        doc.text(`IGST: Rs ${fmt(invoice.totalIgst)}`, 196, summaryY + 5, {
          align: "right",
        });
      } else {
        doc.text(
          `CGST: Rs ${fmt(invoice.totalCgst)}  |  SGST: Rs ${fmt(invoice.totalSgst)}`,
          196,
          summaryY + 5,
          { align: "right" }
        );
      }
      doc.text(`Round-Off: Rs ${roundOff >= 0 ? "+" : ""}${roundOff.toFixed(2)}`, 196, summaryY + 10, {
        align: "right",
      });
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(`Grand Total: Rs ${fmt(roundedTotal)}`, 196, summaryY + 17, {
        align: "right",
      });

      doc.setFontSize(8.5);
      doc.setFont("helvetica", "bold");
      doc.text("Amount in Words:", 14, summaryY + 25);
      doc.setFont("helvetica", "normal");
      doc.text(words, 14, summaryY + 30);

      if (!isCreditNote && qrDataUrl) {
        doc.addImage(qrDataUrl, "PNG", 14, summaryY - 2, 26, 26);
        doc.setFontSize(7.5);
        doc.text("Scan to Pay via UPI", 14, summaryY + 26);
      }

      doc.setFontSize(8);
      doc.setTextColor(120);
      doc.text(
        "Generated by voice via MunimFlow • Original for Recipient",
        105,
        285,
        { align: "center" }
      );

      doc.save(`${docNumber}.pdf`);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-2xl bg-white text-gray-900 shadow-2xl overflow-hidden my-8">
        <div className="px-6 py-4 bg-gray-950 text-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-semibold">
              {isCreditNote ? "Credit Note PDF Preview" : "GST Tax Invoice PDF Preview"}
            </span>
            <span className="text-xs font-mono text-emerald-400">{docNumber}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPdf}
              className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition disabled:opacity-50"
            >
              {downloading ? "Generating..." : "Download GST PDF"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1.5 text-xs rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300"
            >
              Close
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5 text-xs">
          <div className="flex flex-wrap justify-between gap-4 border-b border-gray-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-gray-950">{seller.name}</h2>
              <p className="text-gray-600">
                {seller.city} · GSTIN: <span className="font-mono">{seller.gstin || "N/A"}</span> · State Code:{" "}
                <span className="font-mono">{seller.stateCode}</span>
              </p>
              <p className="text-gray-600 font-mono mt-0.5">UPI VPA: {seller.upiVpa || "N/A"}</p>
            </div>
            <div className="text-right">
              <div className="text-base font-bold tracking-wide text-gray-950">
                {isCreditNote ? "CREDIT NOTE (SALES RETURN)" : "TAX INVOICE"}
              </div>
              <div className="font-mono text-gray-700 mt-0.5">{docNumber}</div>
              <div className="text-gray-600">Date: {invoice.date}</div>
              <div className="mt-1 inline-block px-2 py-0.5 rounded bg-gray-100 border border-gray-300 font-medium text-gray-800">
                {formatPaymentLabel(invoice)}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-gray-50 border border-gray-200 p-3.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
              Bill To
            </div>
            <div className="text-sm font-semibold text-gray-950 mt-0.5">{invoice.partyName}</div>
            <div className="text-gray-600 mt-0.5">
              GSTIN: <span className="font-mono">{invoice.partyGstin || "Unregistered"}</span> · City:{" "}
              {party?.city || "—"} · State Code:{" "}
              <span className="font-mono">{invoice.partyStateCode}</span> · Phone: {party?.phone || "—"}
            </div>
          </div>

          <div className="overflow-x-auto border border-gray-200 rounded-xl">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-900 text-white text-[10px] uppercase tracking-wider">
                  <th className="py-2 px-2.5">#</th>
                  <th className="py-2 px-2.5">Description</th>
                  <th className="py-2 px-2.5">HSN/SAC</th>
                  <th className="py-2 px-2.5 text-right">Qty & Unit</th>
                  <th className="py-2 px-2.5 text-right">Rate (₹)</th>
                  <th className="py-2 px-2.5 text-right">Disc %</th>
                  <th className="py-2 px-2.5 text-right">Taxable</th>
                  <th className="py-2 px-2.5 text-right">GST %</th>
                  <th className="py-2 px-2.5 text-right">Total (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {invoice.lines.map((l, idx) => (
                  <tr key={l.skuId}>
                    <td className="py-2 px-2.5 font-mono text-gray-500">{idx + 1}</td>
                    <td className="py-2 px-2.5 font-medium text-gray-900">{l.skuName}</td>
                    <td className="py-2 px-2.5 font-mono text-gray-600">{l.hsn}</td>
                    <td className="py-2 px-2.5 text-right font-mono">
                      {l.qty} {l.unit}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono">₹{fmt(l.unitPrice)}</td>
                    <td className="py-2 px-2.5 text-right font-mono">{l.discountPct}%</td>
                    <td className="py-2 px-2.5 text-right font-mono">₹{fmt(l.taxableValue)}</td>
                    <td className="py-2 px-2.5 text-right font-mono">{l.gstPct}%</td>
                    <td className="py-2 px-2.5 text-right font-mono font-semibold text-gray-950">
                      ₹{fmt(l.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap justify-between items-start gap-6 pt-2">
            <div className="flex items-start gap-3">
              {!isCreditNote && qrDataUrl && (
                <div className="p-2 border border-gray-200 rounded-xl bg-white text-center shrink-0">
                  <img src={qrDataUrl} alt="UPI Payment QR" className="w-24 h-24" />
                  <div className="text-[10px] font-medium text-gray-600 mt-1">
                    Scan to Pay via UPI
                  </div>
                </div>
              )}
              <div className="space-y-1 max-w-sm">
                <div className="text-[10px] uppercase tracking-wider font-bold text-gray-500">
                  Grand Total in Words
                </div>
                <div className="text-xs font-semibold text-gray-900">{words}</div>
              </div>
            </div>

            <div className="min-w-[220px] space-y-1 text-right">
              <div className="flex justify-between text-gray-600">
                <span>Taxable Subtotal</span>
                <span className="font-mono">₹{fmt(invoice.totalTaxableValue)}</span>
              </div>
              {isInterState ? (
                <div className="flex justify-between text-gray-600">
                  <span>IGST</span>
                  <span className="font-mono">₹{fmt(invoice.totalIgst)}</span>
                </div>
              ) : (
                <>
                  <div className="flex justify-between text-gray-600">
                    <span>CGST</span>
                    <span className="font-mono">₹{fmt(invoice.totalCgst)}</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>SGST</span>
                    <span className="font-mono">₹{fmt(invoice.totalSgst)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-gray-600">
                <span>Round-Off</span>
                <span className="font-mono">
                  {roundOff >= 0 ? "+" : ""}
                  {roundOff.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-gray-950 border-t border-gray-300 pt-1.5 mt-1.5">
                <span>Grand Total</span>
                <span className="font-mono">₹{fmt(roundedTotal)}</span>
              </div>
            </div>
          </div>

          <div className="text-center text-[11px] text-gray-500 border-t border-gray-200 pt-3">
            Generated by voice via MunimFlow • Original for Recipient
          </div>
        </div>
      </div>
    </div>
  );
}
