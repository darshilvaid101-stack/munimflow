"use client";

import { useState } from "react";
import type { Party } from "@/lib/types";

interface PartiesTabProps {
  parties: Party[];
  onMutated: () => Promise<void>;
  onToast: (msg: string) => void;
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-IN");
}

export function PartiesTab({ parties, onMutated, onToast }: PartiesTabProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Party | null>(null);
  const [name, setName] = useState("");
  const [city, setCity] = useState("Indore");
  const [gstin, setGstin] = useState("");
  const [stateCode, setStateCode] = useState("23");
  const [phone, setPhone] = useState("");
  const [creditLimit, setCreditLimit] = useState("50000");
  const [aliasesText, setAliasesText] = useState("");
  const [saving, setSaving] = useState(false);

  const openAdd = () => {
    setEditing(null);
    setName("");
    setCity("Indore");
    setGstin("");
    setStateCode("23");
    setPhone("");
    setCreditLimit("50000");
    setAliasesText("");
    setModalOpen(true);
  };

  const openEdit = (p: Party) => {
    setEditing(p);
    setName(p.name);
    setCity(p.city);
    setGstin(p.gstin);
    setStateCode(p.stateCode);
    setPhone(p.phone);
    setCreditLimit(String(p.creditLimit));
    setAliasesText(p.aliases.join(", "));
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    const aliases = aliasesText
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const payload = {
      name: name.trim(),
      city: city.trim(),
      gstin: gstin.trim().toUpperCase(),
      stateCode: stateCode.trim() || "23",
      phone: phone.trim(),
      creditLimit: Number(creditLimit) || 50000,
      aliases: aliases.length > 0 ? aliases : [name.trim().toLowerCase()],
    };

    if (editing) {
      await fetch(`/api/parties/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      onToast(`Updated ${payload.name}`);
    } else {
      await fetch("/api/parties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      onToast(`Added ${payload.name}`);
    }
    setSaving(false);
    setModalOpen(false);
    await onMutated();
  };

  const handleDelete = async (p: Party) => {
    if (!window.confirm(`Delete party "${p.name}"?`)) return;
    await fetch(`/api/parties/${p.id}`, { method: "DELETE" });
    onToast(`Deleted ${p.name}`);
    await onMutated();
  };

  const handleSimulateUpi = async (p: Party) => {
    const amount = Math.min(p.balance, 10000) || 5000;
    const res = await fetch("/api/payments/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ partyId: p.id, amount, mode: "UPI" }),
    });
    const data = await res.json();
    onToast(data.summary || `UPI ₹${fmt(amount)} settled`);
    await onMutated();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-gray-100">Parties & Credit Control</h2>
          <p className="text-xs text-gray-500">
            Manage buyers, GSTINs, credit limits, and Verified Trade Scores
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition"
        >
          + Add Party
        </button>
      </div>

      <div className="rounded-2xl bg-[#111620] border border-gray-800 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-gray-800 text-[11px] uppercase tracking-wider text-gray-500">
              <th className="py-3 px-4">Party & Aliases</th>
              <th className="py-3 px-4">City / GSTIN</th>
              <th className="py-3 px-4">Balance vs Credit Limit</th>
              <th className="py-3 px-4 text-center">Overdue</th>
              <th className="py-3 px-4 text-center">Verified Trade Score</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800/70">
            {parties.map((p) => {
              const pct = p.creditLimit > 0 ? Math.min(100, (p.balance / p.creditLimit) * 100) : 0;
              const barColor =
                pct > 90 ? "bg-rose-500" : pct > 80 ? "bg-amber-500" : "bg-emerald-500";
              return (
                <tr key={p.id} className="hover:bg-gray-900/40">
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-gray-100">{p.name}</div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {p.aliases.slice(0, 3).map((a) => (
                        <span
                          key={a}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 border border-gray-700"
                        >
                          {a}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="text-xs text-gray-200">{p.city || "—"}</div>
                    <div className="text-xs font-mono text-gray-500">{p.gstin || "No GSTIN"}</div>
                  </td>
                  <td className="py-3.5 px-4 min-w-[200px]">
                    <div className="flex justify-between text-xs font-mono mb-1">
                      <span className="text-gray-100">₹{fmt(p.balance)}</span>
                      <span className="text-gray-500">/ ₹{fmt(p.creditLimit)}</span>
                    </div>
                    <div className="h-1.5 w-full bg-gray-800 rounded-full overflow-hidden">
                      <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    {p.oldestOverdueDays > p.paymentTermsDays ? (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-rose-950/60 text-rose-300 border border-rose-800/70">
                        {p.oldestOverdueDays}d overdue
                      </span>
                    ) : p.oldestOverdueDays > 0 ? (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-amber-950/60 text-amber-300 border border-amber-800/70">
                        {p.oldestOverdueDays}d
                      </span>
                    ) : (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-950/60 text-emerald-300 border border-emerald-800/70">
                        Current
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#151B24] border border-gray-800 text-xs">
                      <span className="font-mono font-semibold text-emerald-400">
                        {p.verifiedTradeScore}/100
                      </span>
                      <span className="text-gray-500">· {p.onTimeStreak} streak</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                    {p.balance > 0 && (
                      <button
                        type="button"
                        onClick={() => handleSimulateUpi(p)}
                        className="px-2.5 py-1 text-xs rounded-lg bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-800/70"
                      >
                        Simulate UPI Paid
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="px-2.5 py-1 text-xs rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-200"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p)}
                      className="px-2.5 py-1 text-xs rounded-lg bg-rose-950/50 hover:bg-rose-900/60 text-rose-300 border border-rose-900/60"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
            {parties.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-gray-500 text-sm">
                  No parties yet. Add one via &ldquo;+ Add Party&rdquo; or dictate in the Voice Cockpit.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md rounded-2xl bg-[#111620] border border-gray-800 p-5 space-y-3"
          >
            <h3 className="text-base font-semibold text-gray-100">
              {editing ? `Edit ${editing.name}` : "Add New Party"}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs text-gray-400 mb-1">Party Name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm text-gray-100"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">City</label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm text-gray-100"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">State Code</label>
                <input
                  value={stateCode}
                  onChange={(e) => setStateCode(e.target.value)}
                  maxLength={2}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm font-mono text-gray-100"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">GSTIN</label>
                <input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm font-mono text-gray-100"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Credit Limit (₹)</label>
                <input
                  type="number"
                  value={creditLimit}
                  onChange={(e) => setCreditLimit(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm font-mono text-gray-100"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-gray-400 mb-1">Phone</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm text-gray-100"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-gray-400 mb-1">
                  Voice Aliases (comma-separated)
                </label>
                <input
                  value={aliasesText}
                  onChange={(e) => setAliasesText(e.target.value)}
                  placeholder="sharma ji, sharma"
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm text-gray-100"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-xs rounded-lg bg-gray-800 text-gray-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                {saving ? "Saving..." : "Save Party"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
