"use client";

import { useState } from "react";
import type { BusinessWorkspace, Invoice } from "@/lib/types";
import { ComplianceExportModal } from "./ComplianceExportModal";

interface InvoicesComplianceTabProps {
  workspace: BusinessWorkspace;
  onOpenPdf: (inv: Invoice) => void;
  onOpenWhatsApp: (inv: Invoice) => void;
  onMutated: () => Promise<void>;
  onToast: (msg: string) => void;
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-IN");
}

export function InvoicesComplianceTab({
  workspace,
  onOpenPdf,
  onOpenWhatsApp,
  onMutated,
  onToast,
}: InvoicesComplianceTabProps) {
  const [subTab, setSubTab] = useState<"invoices" | "ledger">("invoices");
  const [inspectMode, setInspectMode] = useState<"tally" | "gstr1" | null>(null);

  const handleMarkPaid = async (inv: Invoice) => {
    const res = await fetch("/api/payments/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        partyId: inv.partyId,
        invoiceId: inv.id,
        amount: inv.grandTotal,
        mode: "UPI",
      }),
    });
    const data = await res.json();
    onToast(data.summary || `Marked ${inv.invoiceNumber} PAID`);
    await onMutated();
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#111620] border border-gray-800 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-gray-100">
            CA & ERP Compliance Center
          </h2>
          <p className="text-xs text-gray-500">
            Inspect live TallyPrime XML vouchers, GSTR-1 B2B filings, GST PDFs, and immutable audit trail
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setInspectMode("tally")}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#151B24] hover:bg-gray-800 border border-gray-700 text-gray-100 transition"
          >
            Inspect & Download TallyPrime XML
          </button>
          <button
            type="button"
            onClick={() => setInspectMode("gstr1")}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition"
          >
            Inspect & Download GSTR-1 (JSON / CSV)
          </button>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setSubTab("invoices")}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition ${
            subTab === "invoices"
              ? "bg-gray-100 text-gray-950 border-gray-100"
              : "bg-[#151B24] text-gray-300 border-gray-800 hover:border-gray-700"
          }`}
        >
          Invoices & Credit Notes ({workspace.invoices.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab("ledger")}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition ${
            subTab === "ledger"
              ? "bg-gray-100 text-gray-950 border-gray-100"
              : "bg-[#151B24] text-gray-300 border-gray-800 hover:border-gray-700"
          }`}
        >
          Immutable Audit Ledger ({workspace.ledger.length})
        </button>
      </div>

      {subTab === "invoices" ? (
        <div className="rounded-2xl bg-[#111620] border border-gray-800 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-800 text-[11px] uppercase tracking-wider text-gray-500">
                <th className="py-3 px-4">Document</th>
                <th className="py-3 px-4">Party</th>
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3 text-right">Amount</th>
                <th className="py-3 px-3 text-center">Tax Type</th>
                <th className="py-3 px-3 text-center">Profit / Margin</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/70">
              {workspace.invoices.map((inv) => {
                const statusCls =
                  inv.status === "PAID"
                    ? "bg-emerald-950/60 text-emerald-300 border-emerald-800/70"
                    : inv.status === "COD"
                      ? "bg-amber-950/60 text-amber-300 border-amber-800/70"
                      : inv.status === "CREDITED"
                        ? "bg-gray-800 text-gray-200 border-gray-600"
                        : "bg-rose-950/60 text-rose-300 border-rose-800/70";
                return (
                  <tr key={inv.id} className="hover:bg-gray-900/40">
                    <td className="py-3 px-4 font-mono text-gray-100 whitespace-nowrap">
                      {inv.invoiceNumber}{" "}
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-400">
                        {inv.type === "CREDIT_NOTE" ? "CN" : "INV"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-gray-200">{inv.partyName}</td>
                    <td className="py-3 px-3 text-xs text-gray-400 whitespace-nowrap">{inv.date}</td>
                    <td className="py-3 px-3 text-right font-mono text-gray-100">
                      ₹{fmt(inv.grandTotal)}
                    </td>
                    <td className="py-3 px-3 text-center text-xs text-gray-400">
                      {inv.totalIgst > 0 ? "IGST" : "CGST+SGST"}
                    </td>
                    <td className="py-3 px-3 text-center font-mono text-xs text-emerald-400">
                      ₹{fmt(inv.grossProfit)} ({inv.marginPct}%)
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className={`text-[11px] px-2 py-0.5 rounded-full border ${statusCls}`}>
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenPdf(inv)}
                        className="px-2.5 py-1 text-xs rounded-lg bg-[#151B24] hover:bg-gray-800 border border-gray-700 text-gray-200"
                      >
                        GST PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenWhatsApp(inv)}
                        className="px-2.5 py-1 text-xs rounded-lg bg-[#151B24] hover:bg-gray-800 border border-gray-700 text-emerald-300"
                      >
                        WhatsApp + UPI
                      </button>
                      {(inv.status === "UNPAID" || inv.status === "COD") && (
                        <button
                          type="button"
                          onClick={() => handleMarkPaid(inv)}
                          className="px-2.5 py-1 text-xs rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
                        >
                          Mark Paid
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {workspace.invoices.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-gray-500 text-sm">
                    No invoices or credit notes yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111620] border border-gray-800 divide-y divide-gray-800/70">
          {workspace.ledger.map((entry) => (
            <div
              key={entry.id}
              className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-3">
                <span className="px-2 py-0.5 rounded-md font-mono text-[10px] bg-gray-800 text-gray-300 border border-gray-700">
                  {entry.type}
                </span>
                <div>
                  <div className="font-medium text-gray-100">{entry.partyName}</div>
                  <div className="text-gray-400">{entry.note}</div>
                </div>
              </div>
              <div className="text-right font-mono">
                <div className="text-gray-100 font-semibold">₹{fmt(entry.amount)}</div>
                <div className="text-[11px] text-gray-500">
                  Bal ₹{fmt(entry.balanceAfter)} ·{" "}
                  {new Date(entry.createdAt).toLocaleString("en-IN")}
                </div>
              </div>
            </div>
          ))}
          {workspace.ledger.length === 0 && (
            <div className="p-8 text-center text-sm text-gray-500">No ledger entries yet.</div>
          )}
        </div>
      )}

      <ComplianceExportModal
        mode={inspectMode}
        workspace={workspace}
        onClose={() => setInspectMode(null)}
        onToast={onToast}
      />
    </div>
  );
}
