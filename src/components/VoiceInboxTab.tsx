"use client";

import { useState, useEffect, useCallback } from "react";
import type {
  BusinessWorkspace,
  DraftEvaluation,
  DraftInvoice,
} from "@/lib/types";

interface EvaluatedOrder {
  orderId: string;
  partyName: string;
  transcript: string;
  classification: "SAFE" | "NEEDS_REVIEW";
  draft: DraftEvaluation | null;
}

interface VoiceInboxTabProps {
  workspace: BusinessWorkspace;
  onMutated: () => Promise<void>;
  onToast: (msg: string) => void;
  onReviewInCockpit: (draft: DraftInvoice, evaluation: DraftEvaluation) => void;
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-IN");
}

export function VoiceInboxTab({
  workspace,
  onMutated,
  onToast,
  onReviewInCockpit,
}: VoiceInboxTabProps) {
  const [evaluated, setEvaluated] = useState<EvaluatedOrder[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [approving, setApproving] = useState(false);
  const [simOpen, setSimOpen] = useState(false);
  const [simPartyId, setSimPartyId] = useState(workspace.parties[0]?.id || "");
  const [simTranscript, setSimTranscript] = useState("");
  const [simListening, setSimListening] = useState(false);

  const analyzeInbox = useCallback(async () => {
    setAnalyzing(true);
    try {
      const res = await fetch("/api/inbox/process", { method: "POST" });
      const data = await res.json();
      setEvaluated(data.orders || []);
    } finally {
      setAnalyzing(false);
    }
  }, []);

  useEffect(() => {
    analyzeInbox();
  }, [analyzeInbox, workspace.inboxOrders.length]);

  useEffect(() => {
    if (!simPartyId && workspace.parties[0]?.id) {
      setSimPartyId(workspace.parties[0].id);
    }
  }, [simPartyId, workspace.parties]);

  const handleBatchApprove = async () => {
    setApproving(true);
    try {
      const res = await fetch("/api/inbox/batch-approve", { method: "POST" });
      const data = await res.json();
      onToast(data.summary || `Approved ${data.approvedIds?.length || 0} safe orders`);
      await onMutated();
      await analyzeInbox();
    } finally {
      setApproving(false);
    }
  };

  const handleAddSimulated = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simPartyId || !simTranscript.trim()) return;
    const res = await fetch("/api/inbox/add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ partyId: simPartyId, transcript: simTranscript.trim() }),
    });
    if (res.ok) {
      setSimTranscript("");
      setSimOpen(false);
      onToast("Incoming buyer voice note added & analyzed");
      await onMutated();
      await analyzeInbox();
    }
  };

  const handleMiniMic = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      onToast("Browser mic unavailable — dictate via Wispr Flow or type directly.");
      return;
    }
    const rec = new Rec();
    rec.lang = "en-IN";
    rec.onresult = (ev) => {
      let text = "";
      for (let i = 0; i < ev.results.length; i++) {
        text += ev.results[i][0].transcript;
      }
      setSimTranscript(text);
    };
    rec.onerror = () => setSimListening(false);
    rec.onend = () => setSimListening(false);
    setSimListening(true);
    rec.start();
  };

  const handleDismiss = async (orderId: string) => {
    await fetch("/api/inbox/dismiss", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId }),
    });
    onToast("Order dismissed");
    await onMutated();
    await analyzeInbox();
  };

  const safeOrders = evaluated.filter((o) => o.classification === "SAFE");
  const reviewOrders = evaluated.filter((o) => o.classification === "NEEDS_REVIEW");
  const totalBatchValue = evaluated.reduce(
    (sum, o) => sum + (o.draft?.invoice.grandTotal || 0),
    0
  );

  const processedOrDismissed = workspace.inboxOrders.filter(
    (o) => o.status !== "PENDING"
  );

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#111620] border border-gray-800 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-gray-500">
              Pending Orders
            </div>
            <div className="text-lg font-bold font-mono text-gray-100">
              {evaluated.length}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-emerald-400">
              Safe to Dispatch
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400">
              {safeOrders.length}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-amber-400">
              Needs Owner Review
            </div>
            <div className="text-lg font-bold font-mono text-amber-400">
              {reviewOrders.length}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-gray-500">
              Batch Invoice Value
            </div>
            <div className="text-lg font-bold font-mono text-gray-100">
              ₹{fmt(totalBatchValue)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSimOpen((v) => !v)}
            className="px-3 py-2 text-xs font-medium rounded-lg bg-[#151B24] hover:bg-gray-800 border border-gray-700 text-gray-200 transition"
          >
            {simOpen ? "Close Simulator" : "+ Simulate Buyer Voice Note"}
          </button>
          <button
            type="button"
            disabled={analyzing}
            onClick={analyzeInbox}
            className="px-3 py-2 text-xs font-medium rounded-lg bg-[#151B24] hover:bg-gray-800 border border-gray-700 text-gray-200 transition disabled:opacity-50"
          >
            {analyzing ? "Analyzing..." : "Analyze All Voice Notes"}
          </button>
          <button
            type="button"
            disabled={approving || safeOrders.length === 0}
            onClick={handleBatchApprove}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition disabled:opacity-40"
          >
            {approving
              ? "Approving..."
              : `Batch Approve All Safe Orders (${safeOrders.length})`}
          </button>
        </div>
      </div>

      {simOpen && (
        <form
          onSubmit={handleAddSimulated}
          className="rounded-2xl bg-[#151B24] border border-gray-700 p-4 space-y-3"
        >
          <div className="text-xs font-semibold uppercase tracking-wider text-gray-300">
            Simulate Incoming WhatsApp Buyer Voice Note
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={simPartyId}
              onChange={(e) => setSimPartyId(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-xs text-gray-100"
            >
              {workspace.parties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.city || "Local"})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleMiniMic}
              className={`px-3 py-2 rounded-lg text-xs font-medium border ${
                simListening
                  ? "bg-rose-600 border-rose-500 text-white"
                  : "bg-[#0D1117] border-gray-700 text-gray-200 hover:bg-gray-800"
              }`}
            >
              {simListening ? "Listening..." : "● Mic"}
            </button>
            <input
              value={simTranscript}
              onChange={(e) => setSimTranscript(e.target.value)}
              placeholder='e.g. "Bhaiya 5 peti Parle-G aur 3 bora atta bhej dena"'
              className="flex-1 min-w-[240px] px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-xs text-gray-100 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={!simTranscript.trim()}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40"
            >
              Add to Inbox
            </button>
          </div>
        </form>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        {evaluated.map((item) => {
          const party = workspace.parties.find((p) => p.name === item.partyName);
          const rawOrder = workspace.inboxOrders.find((o) => o.id === item.orderId);
          const isSafe = item.classification === "SAFE";
          const inv = item.draft?.invoice;

          return (
            <div
              key={item.orderId}
              className={`rounded-2xl bg-[#111620] border overflow-hidden flex flex-col justify-between ${
                isSafe ? "border-emerald-900/60" : "border-amber-800/70"
              }`}
            >
              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-gray-100">
                      {item.partyName}
                      {party?.city ? (
                        <span className="text-xs font-normal text-gray-400">
                          {" "}
                          · {party.city}
                        </span>
                      ) : null}
                    </div>
                    {rawOrder && (
                      <div className="text-[11px] text-gray-500">
                        {new Date(rawOrder.receivedAt).toLocaleString("en-IN")}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {inv && (
                      <span className="px-2 py-0.5 text-[11px] rounded-full bg-gray-800 text-gray-300 border border-gray-700">
                        {inv.totalIgst > 0 ? "IGST" : "CGST+SGST"}
                      </span>
                    )}
                    <span
                      className={`px-2.5 py-0.5 text-[11px] font-semibold rounded-full border ${
                        isSafe
                          ? "bg-emerald-950/60 text-emerald-300 border-emerald-700"
                          : "bg-amber-950/60 text-amber-300 border-amber-700"
                      }`}
                    >
                      {isSafe ? "SAFE TO DISPATCH" : "NEEDS OWNER REVIEW"}
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#0D1117] border border-gray-800 text-xs text-gray-300 italic">
                  &ldquo;{item.transcript}&rdquo;
                </div>

                {inv && (
                  <div className="space-y-2">
                    <div className="space-y-1">
                      {inv.lines.map((l) => (
                        <div
                          key={l.skuId}
                          className="flex justify-between text-xs text-gray-300"
                        >
                          <span>
                            {l.qty} {l.unit} × {l.skuName}
                            {l.discountPct > 0 ? ` (-${l.discountPct}%)` : ""}
                          </span>
                          <span className="font-mono text-gray-100">
                            ₹{fmt(l.lineTotal)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-gray-800 flex items-center justify-between text-xs">
                      <span className="text-gray-400">
                        Est. Margin:{" "}
                        <strong
                          className={
                            inv.marginPct < 5 ? "text-rose-400" : "text-emerald-400"
                          }
                        >
                          {inv.marginPct}%
                        </strong>
                      </span>
                      <span className="font-mono text-sm font-bold text-gray-50">
                        Total ₹{fmt(inv.grandTotal)}
                      </span>
                    </div>
                  </div>
                )}

                {!isSafe && item.draft && (
                  <div className="space-y-1.5 pt-1">
                    {item.draft.stockWarnings.map((sw) => (
                      <div
                        key={sw.skuId}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-950/40 border border-amber-800/70 text-[11px] text-amber-200"
                      >
                        Stock Short: {sw.skuName} ({sw.requested} requested / {sw.available} available)
                      </div>
                    ))}
                    {item.draft.creditWarning && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-rose-950/40 border border-rose-800/70 text-[11px] text-rose-200">
                        Credit Limit Exceeded: ₹{fmt(item.draft.creditWarning.projectedBalance)} vs
                        limit ₹{fmt(item.draft.creditWarning.creditLimit)}
                      </div>
                    )}
                    {item.draft.marginWarnings.map((mw) => (
                      <div
                        key={mw.skuId}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-950/40 border border-rose-800/70 text-[11px] text-rose-200"
                      >
                        Margin Floor Breached on {mw.skuName} ({mw.actualMarginPct}% vs{" "}
                        {mw.minMarginPct}% floor; max safe {mw.maxSafeDiscountPct}%)
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {!isSafe && item.draft && (
                <div className="px-4 py-3 border-t border-gray-800 bg-[#151B24] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleDismiss(item.orderId)}
                    className="px-3 py-1.5 text-xs rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = item.draft!;
                      onReviewInCockpit(
                        {
                          type: d.invoice.type,
                          partyId: d.invoice.partyId,
                          lines: d.invoice.lines.map((l) => ({
                            skuId: l.skuId,
                            qty: l.qty,
                            unitPrice: l.unitPrice,
                            discountPct: l.discountPct,
                          })),
                          paymentMode: d.invoice.paymentMode,
                          rawTranscript: item.transcript,
                        },
                        d
                      );
                    }}
                    className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-500 hover:bg-amber-400 text-gray-950 transition"
                  >
                    Review & Fix in Voice Cockpit
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {evaluated.length === 0 && (
          <div className="col-span-full rounded-2xl bg-[#111620] border border-gray-800 p-8 text-center text-sm text-gray-500">
            No pending WhatsApp buyer voice notes. Use &ldquo;+ Simulate Buyer Voice Note&rdquo; to
            test live incoming orders.
          </div>
        )}
      </div>

      {processedOrDismissed.length > 0 && (
        <div className="rounded-2xl bg-[#111620] border border-gray-800 p-4 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            Processed / Dismissed ({processedOrDismissed.length})
          </div>
          <div className="grid md:grid-cols-2 gap-2">
            {processedOrDismissed.map((o) => (
              <div
                key={o.id}
                className="px-3 py-2 rounded-xl bg-[#0D1117] border border-gray-800 flex items-center justify-between text-xs"
              >
                <span className="text-gray-300 truncate mr-2">
                  <strong>{o.partyName}:</strong> {o.transcript}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] border shrink-0 ${
                    o.status === "PROCESSED"
                      ? "bg-emerald-950/50 text-emerald-300 border-emerald-800/70"
                      : "bg-gray-800 text-gray-400 border-gray-700"
                  }`}
                >
                  {o.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
