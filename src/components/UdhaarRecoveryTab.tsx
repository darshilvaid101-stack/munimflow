"use client";

import { useState } from "react";
import type { BusinessWorkspace, Party } from "@/lib/types";
import type { UILanguage } from "./TopBar";

interface UdhaarRecoveryTabProps {
  workspace: BusinessWorkspace;
  language: UILanguage;
  onMutated: () => Promise<void>;
  onToast: (msg: string) => void;
}

type RecoveryFilter = "ALL" | "OVERDUE_15" | "HIGH_RISK";
type Tone = "Polite" | "Firm" | "Urgent";

function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-IN");
}

function getTone(p: Party): Tone {
  const util = p.creditLimit > 0 ? p.balance / p.creditLimit : 0;
  if (p.oldestOverdueDays > 20 || util > 0.8) return "Urgent";
  if (p.oldestOverdueDays >= 15) return "Firm";
  return "Polite";
}

function buildReminderPreview(
  p: Party,
  tone: Tone,
  lang: UILanguage,
  firmName: string,
  upiVpa: string
): string {
  const amt = fmt(p.balance);
  const upiLink = `upi://pay?pa=${upiVpa || "firm@upi"}&am=${Math.round(p.balance)}&tn=${encodeURIComponent(p.name)}`;

  if (lang === "hindi") {
    if (tone === "Urgent") {
      return `नमस्ते ${p.name}, ${firmName} से ज़रूरी सूचना: आपका ₹${amt} (${p.oldestOverdueDays} दिन बकाया) तुरंत जमा करें ताकि अगला बिल चालू रहे। UPI: ${upiLink}`;
    }
    if (tone === "Firm") {
      return `नमस्ते ${p.name}, ${firmName} की ओर से याद दिलाना है कि आपका ₹${amt} (${p.oldestOverdueDays} दिन) बकाया है। कृपया आज भुगतान करें। UPI: ${upiLink}`;
    }
    return `नमस्ते ${p.name}, ${firmName} की ओर से विनम्र अनुरोध: ₹${amt} का भुगतान समय पर करें। UPI: ${upiLink}`;
  }

  if (lang === "english") {
    if (tone === "Urgent") {
      return `Urgent from ${firmName}: ${p.name}, your balance of ₹${amt} is ${p.oldestOverdueDays} days overdue. Please clear immediately to keep credit active. Pay: ${upiLink}`;
    }
    if (tone === "Firm") {
      return `Reminder from ${firmName}: ${p.name}, ₹${amt} is pending (${p.oldestOverdueDays}d). Kindly settle today. Pay via UPI: ${upiLink}`;
    }
    return `Hi ${p.name}, friendly reminder from ${firmName} for ₹${amt}. Pay seamlessly via UPI: ${upiLink}`;
  }

  if (tone === "Urgent") {
    return `Urgent ${p.name} ji, ${firmName} se: Aapka ₹${amt} (${p.oldestOverdueDays} din overdue) turant clear kar dein taaki billing chalu rahe. UPI: ${upiLink}`;
  }
  if (tone === "Firm") {
    return `Namaste ${p.name} ji, ${firmName} se reminder: ₹${amt} (${p.oldestOverdueDays} din se baaki) aaj UPI se jama kar dein. Link: ${upiLink}`;
  }
  return `Namaste ${p.name} ji, ${firmName} se polite reminder — ₹${amt} due hai. Aasani se pay karein: ${upiLink}`;
}

export function UdhaarRecoveryTab({
  workspace,
  language,
  onMutated,
  onToast,
}: UdhaarRecoveryTabProps) {
  const [filter, setFilter] = useState<RecoveryFilter>("ALL");
  const [sending, setSending] = useState(false);

  const overdueParties = workspace.parties
    .filter((p) => p.balance > 0)
    .sort((a, b) => b.oldestOverdueDays - a.oldestOverdueDays);

  const politeList = overdueParties.filter((p) => getTone(p) === "Polite");
  const firmList = overdueParties.filter((p) => getTone(p) === "Firm");
  const urgentList = overdueParties.filter((p) => getTone(p) === "Urgent");

  const sumBal = (list: Party[]) => list.reduce((s, p) => s + p.balance, 0);

  const filtered = overdueParties.filter((p) => {
    if (filter === "OVERDUE_15") return p.oldestOverdueDays >= 15;
    if (filter === "HIGH_RISK")
      return p.creditLimit > 0 && p.balance / p.creditLimit > 0.8;
    return true;
  });

  const remindedPartyIds = new Set(
    workspace.ledger.filter((l) => l.type === "REMINDER").map((l) => l.partyId)
  );

  const sendReminders = async (partyIds: string[], tone: string) => {
    if (partyIds.length === 0) return;
    setSending(true);
    try {
      const res = await fetch("/api/actions/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "COMMIT_BULK_REMINDER",
          recoveryFilter: { minOverdueDays: 0, tone, partyIds },
        }),
      });
      const data = await res.json();
      onToast(data.summary || `Queued reminders for ${partyIds.length} parties`);
      await onMutated();
    } finally {
      setSending(false);
    }
  };

  const simulatePayment = async (p: Party) => {
    const amount = Math.min(p.balance, 10000) || p.balance;
    const res = await fetch("/api/payments/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ partyId: p.id, amount, mode: "UPI" }),
    });
    const data = await res.json();
    onToast(data.summary || `₹${fmt(amount)} settled`);
    await onMutated();
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#111620] border border-gray-800 px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-gray-400">
            Total Overdue Udhaar
          </div>
          <div className="text-lg font-bold font-mono text-gray-50 mt-0.5">
            ₹{fmt(sumBal(overdueParties))}
          </div>
        </div>
        <div className="rounded-xl bg-[#111620] border border-gray-800 px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-emerald-400">
            0–15 Days (Polite)
          </div>
          <div className="text-lg font-bold font-mono text-emerald-400 mt-0.5">
            {politeList.length} · ₹{fmt(sumBal(politeList))}
          </div>
        </div>
        <div className="rounded-xl bg-[#111620] border border-gray-800 px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-amber-400">
            15+ Days Overdue (Firm)
          </div>
          <div className="text-lg font-bold font-mono text-amber-400 mt-0.5">
            {firmList.length} · ₹{fmt(sumBal(firmList))}
          </div>
        </div>
        <div className="rounded-xl bg-[#111620] border border-gray-800 px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-rose-400">
            Critical (&gt;20d / &gt;80% Limit)
          </div>
          <div className="text-lg font-bold font-mono text-rose-400 mt-0.5">
            {urgentList.length} · ₹{fmt(sumBal(urgentList))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "ALL", label: `All Overdue (${overdueParties.length})` },
              {
                id: "OVERDUE_15",
                label: `15+ Days Overdue (${
                  overdueParties.filter((p) => p.oldestOverdueDays >= 15).length
                })`,
              },
              {
                id: "HIGH_RISK",
                label: `High Credit Risk >80% (${
                  overdueParties.filter(
                    (p) => p.creditLimit > 0 && p.balance / p.creditLimit > 0.8
                  ).length
                })`,
              },
            ] as const
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setFilter(pill.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition ${
                filter === pill.id
                  ? "bg-gray-100 text-gray-950 border-gray-100"
                  : "bg-[#151B24] text-gray-300 border-gray-800 hover:border-gray-700"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={sending || filtered.length === 0}
          onClick={() =>
            sendReminders(
              filtered.map((p) => p.id),
              filter === "HIGH_RISK" ? "Urgent" : "Firm"
            )
          }
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition disabled:opacity-40"
        >
          {sending
            ? "Sending..."
            : `Send Batch WhatsApp Reminders (${filtered.length})`}
        </button>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        {filtered.map((p) => {
          const tone = getTone(p);
          const pct =
            p.creditLimit > 0 ? Math.min(100, (p.balance / p.creditLimit) * 100) : 0;
          const barColor =
            pct > 80 ? "bg-rose-500" : pct > 60 ? "bg-amber-500" : "bg-emerald-500";
          const toneStyle =
            tone === "Urgent"
              ? "bg-rose-950/60 text-rose-300 border-rose-800/70"
              : tone === "Firm"
                ? "bg-amber-950/60 text-amber-300 border-amber-800/70"
                : "bg-emerald-950/60 text-emerald-300 border-emerald-800/70";
          const preview = buildReminderPreview(
            p,
            tone,
            language,
            workspace.profile.name,
            workspace.profile.upiVpa
          );
          const sent = remindedPartyIds.has(p.id);

          return (
            <div
              key={p.id}
              className="rounded-2xl bg-[#111620] border border-gray-800 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-gray-100">{p.name}</div>
                  <div className="text-xs text-gray-400">
                    {p.phone || "No phone"} · {p.oldestOverdueDays}d overdue · Score{" "}
                    <span className="font-mono text-emerald-400">
                      {p.verifiedTradeScore}/100
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {sent && (
                    <span className="px-2 py-0.5 text-[10px] rounded-full bg-emerald-950/50 text-emerald-300 border border-emerald-800/70">
                      Reminder Sent
                    </span>
                  )}
                  <span
                    className={`px-2.5 py-0.5 text-[11px] font-semibold rounded-full border ${toneStyle}`}
                  >
                    {tone}
                  </span>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-mono mb-1">
                  <span className="text-gray-100">Pending ₹{fmt(p.balance)}</span>
                  <span className="text-gray-500">Limit ₹{fmt(p.creditLimit)}</span>
                </div>
                <div className="h-1.5 w-full bg-gray-800 rounded-full overflow-hidden">
                  <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#0D1117] border border-gray-800 text-xs text-gray-300 leading-relaxed break-words">
                {preview}
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => sendReminders([p.id], tone)}
                  className="px-3 py-1.5 text-xs rounded-lg bg-[#151B24] hover:bg-gray-800 border border-gray-700 text-gray-200 transition"
                >
                  Send Reminder
                </button>
                <button
                  type="button"
                  onClick={() => simulatePayment(p)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition"
                >
                  Simulate UPI Paid
                </button>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="col-span-full rounded-2xl bg-[#111620] border border-gray-800 p-8 text-center text-sm text-gray-500">
            No overdue parties match this filter.
          </div>
        )}
      </div>
    </div>
  );
}
