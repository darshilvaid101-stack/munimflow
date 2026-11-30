"use client";

import type { VoiceParseResult, Party } from "@/lib/types";

interface DraftCardProps {
  result: VoiceParseResult;
  party?: Party;
  confirming: boolean;
  onConfirm: () => Promise<void>;
  onApplySafeDiscount: () => Promise<void>;
  onVoiceEdit: () => void;
  onCancel: () => void;
}

function fmt(n: number): string {
  return n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

export function DraftCard({
  result,
  party,
  confirming,
  onConfirm,
  onApplySafeDiscount,
  onVoiceEdit,
  onCancel,
}: DraftCardProps) {
  if (result.draft) {
    const { invoice, stockWarnings, creditWarning, marginWarnings } = result.draft;
    const isCreditNote = invoice.type === "CREDIT_NOTE";
    const isInterState = invoice.totalIgst > 0;
    const currentBal = party?.balance ?? 0;
    const afterPay = result.inlinePayment
      ? Math.max(0, currentBal - result.inlinePayment.amount)
      : currentBal;
    const projectedBal = isCreditNote
      ? Math.max(0, afterPay - invoice.grandTotal)
      : invoice.paymentMode === "CREDIT"
        ? afterPay + invoice.grandTotal
        : afterPay;

    return (
      <div className="rounded-2xl bg-[#111620] border border-gray-800 overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-gray-800 flex flex-wrap items-center justify-between gap-3 bg-[#151B24]">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider rounded-md border ${
                isCreditNote
                  ? "bg-amber-950/50 text-amber-300 border-amber-800/70"
                  : "bg-emerald-950/50 text-emerald-300 border-emerald-800/70"
              }`}
            >
              {isCreditNote ? "CREDIT NOTE (SALES RETURN)" : "TAX INVOICE DRAFT"}
            </span>
            <span className="text-base font-semibold text-gray-100">
              {invoice.partyName}
            </span>
            <span className="text-xs font-mono text-gray-400">
              {invoice.partyGstin || "Unregistered"}
            </span>
            <span className="px-2 py-0.5 text-[11px] rounded-full bg-gray-800 text-gray-300 border border-gray-700">
              {isInterState ? "Inter-State IGST" : "Intra-State CGST+SGST"}
            </span>
          </div>

          <div className="text-xs font-mono text-gray-400">
            Balance: <span className="text-gray-200">₹{fmt(currentBal)}</span> →{" "}
            <span className={creditWarning ? "text-rose-400 font-semibold" : "text-emerald-400 font-semibold"}>
              ₹{fmt(projectedBal)}
            </span>
          </div>
        </div>

        {result.inlinePayment && (
          <div className="px-5 py-2.5 bg-emerald-950/30 border-b border-emerald-900/50 flex items-center justify-between text-xs">
            <span className="text-emerald-300 font-medium">
              Embedded Payment Receipt Detected: ₹{fmt(result.inlinePayment.amount)} via{" "}
              {result.inlinePayment.mode}
            </span>
            <span className="text-emerald-400/80 font-mono">Will auto-settle on confirm</span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-800 text-[11px] uppercase tracking-wider text-gray-500">
                <th className="py-2.5 px-4">SKU</th>
                <th className="py-2.5 px-3">HSN</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right">Rate</th>
                <th className="py-2.5 px-3 text-right">Disc %</th>
                <th className="py-2.5 px-3 text-right">GST %</th>
                <th className="py-2.5 px-3 text-right">Margin %</th>
                <th className="py-2.5 px-4 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/70">
              {invoice.lines.map((line) => (
                <tr key={line.skuId} className="hover:bg-gray-900/40">
                  <td className="py-2.5 px-4 font-medium text-gray-100">{line.skuName}</td>
                  <td className="py-2.5 px-3 font-mono text-xs text-gray-400">{line.hsn}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-gray-200">
                    {line.qty} {line.unit}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-gray-200">
                    ₹{fmt(line.unitPrice)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-gray-400">
                    {line.discountPct}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-gray-400">
                    {line.gstPct}%
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono ${
                      line.lineMarginPct < 5 ? "text-rose-400 font-semibold" : "text-emerald-400"
                    }`}
                  >
                    {line.lineMarginPct}%
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold text-gray-100">
                    ₹{fmt(line.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {(stockWarnings.length > 0 || creditWarning || marginWarnings.length > 0) && (
          <div className="px-5 py-3 space-y-2 border-t border-gray-800 bg-[#0D1117]">
            {stockWarnings.map((sw) => (
              <div
                key={sw.skuId}
                className="px-3.5 py-2.5 rounded-xl bg-amber-950/40 border border-amber-800/70 text-xs text-amber-200 flex items-center justify-between"
              >
                <span>
                  Stock Alert: <strong>{sw.skuName}</strong> requested{" "}
                  <span className="font-mono">{sw.requested}</span>, available{" "}
                  <span className="font-mono">{sw.available}</span>
                </span>
                <span className="text-amber-400 font-medium">Short by {sw.requested - sw.available}</span>
              </div>
            ))}

            {creditWarning && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-950/40 border border-rose-800/70 text-xs text-rose-200 flex items-center justify-between">
                <span>
                  Credit Limit Breach: Projected balance{" "}
                  <span className="font-mono font-semibold">₹{fmt(creditWarning.projectedBalance)}</span>{" "}
                  exceeds limit <span className="font-mono">₹{fmt(creditWarning.creditLimit)}</span>
                  {creditWarning.overduedays > 0 ? ` (${creditWarning.overduedays}d overdue)` : ""}
                </span>
                <span className="text-rose-400 font-semibold">Switch to COD recommended</span>
              </div>
            )}

            {marginWarnings.map((mw) => (
              <div
                key={mw.skuId}
                className="px-3.5 py-2.5 rounded-xl bg-rose-950/40 border border-rose-800/70 text-xs text-rose-200 flex flex-wrap items-center justify-between gap-2"
              >
                <span>
                  Margin Floor Violation on <strong>{mw.skuName}</strong>: Effective ₹
                  {fmt(mw.effectiveUnitPrice)} ({mw.actualMarginPct}% margin, floor {mw.minMarginPct}%) —{" "}
                  {mw.belowCost ? "BELOW COST!" : `₹${fmt(mw.leakagePerUnit)}/unit leakage`}. Max safe
                  discount: <strong className="font-mono">{mw.maxSafeDiscountPct}%</strong>
                </span>
                <button
                  type="button"
                  onClick={onApplySafeDiscount}
                  className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-gray-950 font-semibold transition"
                >
                  Apply Max Safe Discount ({mw.maxSafeDiscountPct}%)
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="px-5 py-4 border-t border-gray-800 bg-[#151B24] flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <div>
              <div className="text-gray-500">Subtotal</div>
              <div className="font-mono text-sm text-gray-200">₹{fmt(invoice.totalTaxableValue)}</div>
            </div>
            <div>
              <div className="text-gray-500">{isInterState ? "IGST" : "CGST + SGST"}</div>
              <div className="font-mono text-sm text-gray-200">
                ₹{fmt(isInterState ? invoice.totalIgst : invoice.totalCgst + invoice.totalSgst)}
              </div>
            </div>
            <div>
              <div className="text-gray-500">Grand Total</div>
              <div className="font-mono text-lg font-bold text-gray-50">₹{fmt(invoice.grandTotal)}</div>
            </div>
            <div>
              <div className="text-gray-500">Est. Profit</div>
              <div className="font-mono text-sm font-semibold text-emerald-400">
                ₹{fmt(invoice.grossProfit)} ({invoice.marginPct}%)
              </div>
            </div>
            <div>
              <div className="text-gray-500">Payment Mode</div>
              <div className="font-mono text-sm text-gray-200">{invoice.paymentMode}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-3.5 py-2 text-xs font-medium rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700 transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onVoiceEdit}
              className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#0D1117] hover:bg-gray-800 text-gray-200 border border-gray-700 transition"
            >
              Voice Edit
            </button>
            <button
              type="button"
              disabled={confirming}
              onClick={onConfirm}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition disabled:opacity-50"
            >
              {confirming ? "Executing..." : 'Confirm & Execute (Say "Haan bhej do")'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (result.intent === "TEACH_MEMORY" && result.teachMemory) {
    return (
      <div className="rounded-2xl bg-[#111620] border border-gray-800 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
            Teach Vernacular Trade Memory ({result.teachMemory.kind})
          </div>
          <div className="text-sm text-gray-100 mt-1">
            &ldquo;{result.teachMemory.phrase}&rdquo; →{" "}
            <strong className="text-emerald-300">{result.teachMemory.targetName}</strong>
            {result.teachMemory.kind === "RATE" ? ` (₹${result.teachMemory.value})` : ""}
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 text-xs rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={confirming}
            onClick={onConfirm}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            {confirming ? "Saving..." : "Confirm & Save"}
          </button>
        </div>
      </div>
    );
  }

  if (result.intent === "CREATE_ENTITY" && result.createEntity) {
    return (
      <div className="rounded-2xl bg-[#111620] border border-gray-800 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
            Create New {result.createEntity.entityType}
          </div>
          <div className="text-xs font-mono text-gray-300 mt-1">
            {JSON.stringify(result.createEntity.data)}
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 text-xs rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={confirming}
            onClick={onConfirm}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            {confirming ? "Creating..." : "Confirm & Create"}
          </button>
        </div>
      </div>
    );
  }

  if (result.intent === "UDHAAR_RECOVERY" && result.recoveryFilter) {
    return (
      <div className="rounded-2xl bg-[#111620] border border-gray-800 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
              Bulk Udhaar Recovery Batch ({result.recoveryFilter.tone} Tone)
            </div>
            <div className="text-sm text-gray-200 mt-0.5">
              {result.recoveryFilter.targets?.length || 0} parties overdue{" "}
              {result.recoveryFilter.minOverdueDays}+ days
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-3.5 py-2 text-xs rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={confirming}
              onClick={onConfirm}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              {confirming ? "Sending..." : "Confirm & Queue Reminders"}
            </button>
          </div>
        </div>
        {result.recoveryFilter.targets && result.recoveryFilter.targets.length > 0 && (
          <div className="grid sm:grid-cols-2 gap-2">
            {result.recoveryFilter.targets.map((t) => (
              <div
                key={t.partyId}
                className="px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-800 flex justify-between text-xs"
              >
                <span className="text-gray-200">{t.partyName}</span>
                <span className="font-mono text-amber-400">
                  ₹{fmt(t.balance)} · {t.overdueDays}d
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (result.intent === "BATCH_INBOX_APPROVE") {
    const count = result.batchApproveIds?.length || 0;
    return (
      <div className="rounded-2xl bg-[#111620] border border-gray-800 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
            Batch Approve Safe Inbox Orders
          </div>
          <div className="text-sm text-gray-100 mt-1">
            {count} safe buyer voice order(s) passed stock, credit, and margin checks.
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 text-xs rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={confirming || count === 0}
            onClick={onConfirm}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40"
          >
            {confirming ? "Approving..." : `Confirm & Approve (${count})`}
          </button>
        </div>
      </div>
    );
  }

  if (result.intent === "COMPOUND_ORDER" && result.inlinePayment && !result.draft) {
    return (
      <div className="rounded-2xl bg-[#111620] border border-gray-800 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
            Payment Receipt Draft
          </div>
          <div className="text-sm text-gray-100 mt-1">
            Record <strong>₹{fmt(result.inlinePayment.amount)}</strong> ({result.inlinePayment.mode})
            from <strong>{result.partyName}</strong>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 text-xs rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={confirming}
            onClick={onConfirm}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            {confirming ? "Recording..." : "Confirm Payment"}
          </button>
        </div>
      </div>
    );
  }

  return null;
}
