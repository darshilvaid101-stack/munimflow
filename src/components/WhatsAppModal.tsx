"use client";

import { useEffect, useState } from "react";
import type { BusinessProfile, Invoice, Party } from "@/lib/types";
import type { UILanguage } from "./TopBar";

interface WhatsAppModalProps {
  invoice: Invoice | null;
  seller: BusinessProfile;
  party?: Party;
  language: UILanguage;
  onClose: () => void;
  onOpenPdf: (inv: Invoice) => void;
  onPaymentSettled: () => Promise<void>;
  onToast: (msg: string) => void;
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-IN");
}

function buildMessage(
  inv: Invoice,
  sellerName: string,
  balance: number,
  upiLink: string,
  lang: UILanguage
): string {
  const amt = fmt(inv.grandTotal);
  const bal = fmt(balance);
  const isCN = inv.type === "CREDIT_NOTE";

  if (lang === "hindi") {
    if (isCN) {
      return `नमस्ते ${inv.partyName}, ${sellerName} की ओर से ₹${amt} का क्रेडिट नोट (${inv.invoiceNumber}) जारी किया गया है। नया बकाया: ₹${bal}।`;
    }
    return `नमस्ते ${inv.partyName}, ${sellerName} से आपका GST बिल ${inv.invoiceNumber} (₹${amt}) संलग्न है। कुल बकाया: ₹${bal}। UPI भुगतान लिंक: ${upiLink}`;
  }

  if (lang === "english") {
    if (isCN) {
      return `Hello ${inv.partyName}, Credit Note ${inv.invoiceNumber} for ₹${amt} has been issued by ${sellerName}. Updated balance: ₹${bal}.`;
    }
    return `Hello ${inv.partyName}, please find attached GST Invoice ${inv.invoiceNumber} for ₹${amt} from ${sellerName}. Current balance: ₹${bal}. Pay via UPI: ${upiLink}`;
  }

  if (isCN) {
    return `Namaste ${inv.partyName} ji, ${sellerName} se ₹${amt} ka Credit Note (${inv.invoiceNumber}) issue ho gaya hai. Updated udhaar: ₹${bal}.`;
  }
  return `Namaste ${inv.partyName} ji, ${sellerName} se aapka GST bill ${inv.invoiceNumber} (₹${amt}) ready hai. Updated udhaar: ₹${bal}. UPI se pay karein: ${upiLink}`;
}

export function WhatsAppModal({
  invoice,
  seller,
  party,
  language,
  onClose,
  onOpenPdf,
  onPaymentSettled,
  onToast,
}: WhatsAppModalProps) {
  const [qrUrl, setQrUrl] = useState("");
  const [settling, setSettling] = useState(false);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    setSettled(false);
  }, [invoice?.id]);

  const roundedAmt = invoice ? Math.round(invoice.grandTotal) : 0;
  const upiLink = invoice
    ? `upi://pay?pa=${encodeURIComponent(seller.upiVpa || "firm@upi")}&pn=${encodeURIComponent(
        seller.name
      )}&am=${roundedAmt}&tn=${encodeURIComponent(invoice.invoiceNumber)}`
    : "";

  useEffect(() => {
    if (!invoice || invoice.type === "CREDIT_NOTE" || !upiLink) {
      setQrUrl("");
      return;
    }
    let active = true;
    import("qrcode")
      .then((QR) => QR.toDataURL(upiLink, { width: 140, margin: 1 }))
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {
        if (active) setQrUrl("");
      });
    return () => {
      active = false;
    };
  }, [invoice, upiLink]);

  if (!invoice) return null;

  const isUnpaid = !settled && (invoice.status === "UNPAID" || invoice.status === "COD");
  const effectiveBalance = party?.balance ?? 0;
  const msgText = buildMessage(invoice, seller.name, effectiveBalance, upiLink, language);

  const handleSimulatePay = async () => {
    setSettling(true);
    try {
      const res = await fetch("/api/payments/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partyId: invoice.partyId,
          invoiceId: invoice.id,
          amount: invoice.grandTotal,
          mode: "UPI",
        }),
      });
      if (res.ok) {
        setSettled(true);
        onToast(`Payment Settled via UPI for ${invoice.invoiceNumber}`);
        await onPaymentSettled();
      }
    } finally {
      setSettling(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#111620] border border-gray-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-[#0D1117] border-b border-gray-800 flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold text-gray-100">
              WhatsApp Business + UPI Dispatch
            </div>
            <div className="text-[11px] text-emerald-400 mt-0.5">
              WhatsApp Cloud API Ready • Running in Zero-Key Sandbox Preview
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 text-xs rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300"
          >
            Close
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <div>
              <div className="font-semibold text-gray-100 text-sm">{invoice.partyName}</div>
              <div className="text-gray-400 font-mono">{party?.phone || "+91 • WhatsApp"}</div>
            </div>
            <div className="text-right">
              <div className="text-gray-400">Updated Udhaar</div>
              <div className="font-mono text-sm font-bold text-amber-400">
                ₹{fmt(effectiveBalance)}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#0B141A] border border-emerald-900/50 p-4 space-y-3">
            <button
              type="button"
              onClick={() => onOpenPdf(invoice)}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#151B24] hover:bg-gray-800 border border-gray-700 text-left transition"
            >
              <div>
                <div className="text-xs font-semibold text-gray-100">
                  {invoice.invoiceNumber}.pdf
                </div>
                <div className="text-[11px] text-gray-400">
                  Attached GST Document · ₹{fmt(invoice.grandTotal)} (Click to view PDF)
                </div>
              </div>
              <span className="text-xs text-emerald-400 font-medium">View PDF</span>
            </button>

            <p className="text-xs text-gray-200 leading-relaxed whitespace-pre-wrap break-words">
              {msgText}
            </p>

            {invoice.type !== "CREDIT_NOTE" && (
              <div className="flex items-center gap-3 pt-2 border-t border-gray-800">
                {qrUrl && (
                  <img
                    src={qrUrl}
                    alt="UPI QR"
                    className="w-20 h-20 rounded-lg bg-white p-1 shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-[11px] font-semibold text-emerald-400">
                    UPI Deep-Link Preview
                  </div>
                  <a
                    href={upiLink}
                    className="block text-[11px] font-mono text-gray-400 hover:text-emerald-300 truncate"
                  >
                    {upiLink}
                  </a>
                </div>
              </div>
            )}
          </div>

          {settled || invoice.status === "PAID" ? (
            <div className="px-4 py-3 rounded-xl bg-emerald-950/50 border border-emerald-700 text-xs font-semibold text-emerald-300 text-center">
              Payment Settled via UPI — Ledger & Verified Trade Score Updated
            </div>
          ) : isUnpaid ? (
            <button
              type="button"
              disabled={settling}
              onClick={handleSimulatePay}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition disabled:opacity-50"
            >
              {settling
                ? "Settling..."
                : `Simulate Buyer Pays via UPI (₹${fmt(invoice.grandTotal)})`}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
