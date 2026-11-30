"use client";

import { useState } from "react";
import type { BusinessProfile } from "@/lib/types";

interface BusinessModalProps {
  open: boolean;
  businesses: BusinessProfile[];
  activeBusinessId: string;
  onClose: () => void;
  onCreatedOrUpdated: () => Promise<void>;
}

export function BusinessModal({
  open,
  businesses,
  activeBusinessId,
  onClose,
  onCreatedOrUpdated,
}: BusinessModalProps) {
  const [mode, setMode] = useState<"create" | "manage">("create");
  const [name, setName] = useState("");
  const [city, setCity] = useState("Indore");
  const [gstin, setGstin] = useState("");
  const [stateCode, setStateCode] = useState("23");
  const [upiVpa, setUpiVpa] = useState("");
  const [minMarginPct, setMinMarginPct] = useState("5");
  const [starterTemplate, setStarterTemplate] = useState<"empty" | "fmcg" | "hardware">("empty");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Business name is required");
      return;
    }
    setSaving(true);
    setError("");
    const res = await fetch("/api/businesses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        city: city.trim(),
        gstin: gstin.trim().toUpperCase(),
        stateCode: stateCode.trim() || "23",
        upiVpa: upiVpa.trim(),
        defaultMinMarginPct: Number(minMarginPct) || 5,
        starterTemplate,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      setError("Failed to create business");
      return;
    }
    setName("");
    setGstin("");
    setUpiVpa("");
    await onCreatedOrUpdated();
    onClose();
  };

  const handleRename = async (b: BusinessProfile) => {
    const nextName = window.prompt("Rename business:", b.name);
    if (!nextName || !nextName.trim()) return;
    await fetch(`/api/businesses/${b.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: nextName.trim() }),
    });
    await onCreatedOrUpdated();
  };

  const handleDelete = async (b: BusinessProfile) => {
    if (!window.confirm(`Delete "${b.name}" workspace?`)) return;
    await fetch(`/api/businesses/${b.id}`, { method: "DELETE" });
    await onCreatedOrUpdated();
    if (businesses.length <= 1) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#111620] border border-gray-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setMode("create")}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition ${
                mode === "create"
                  ? "bg-emerald-600 text-white"
                  : "bg-gray-800 text-gray-400 hover:text-gray-200"
              }`}
            >
              + Create New Business
            </button>
            <button
              type="button"
              onClick={() => setMode("manage")}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition ${
                mode === "manage"
                  ? "bg-emerald-600 text-white"
                  : "bg-gray-800 text-gray-400 hover:text-gray-200"
              }`}
            >
              Manage / Delete ({businesses.length})
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-500 hover:text-gray-200 text-sm px-2 py-1"
          >
            ✕
          </button>
        </div>

        {mode === "create" ? (
          <form onSubmit={handleCreate} className="p-5 space-y-4">
            {error && (
              <div className="text-xs text-rose-300 bg-rose-950/50 border border-rose-800 rounded-lg px-3 py-2">
                {error}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs text-gray-400 mb-1">Business Name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Patel Wholesale"
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm text-gray-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">City</label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm text-gray-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">2-Digit State Code</label>
                <input
                  value={stateCode}
                  onChange={(e) => setStateCode(e.target.value)}
                  maxLength={2}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm font-mono text-gray-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">GSTIN</label>
                <input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  placeholder="23AABCP1234N1Z5"
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm font-mono text-gray-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">UPI VPA</label>
                <input
                  value={upiVpa}
                  onChange={(e) => setUpiVpa(e.target.value)}
                  placeholder="firm@upi"
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm text-gray-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Default Min Margin %</label>
                <input
                  type="number"
                  value={minMarginPct}
                  onChange={(e) => setMinMarginPct(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm font-mono text-gray-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Starter Template</label>
                <select
                  value={starterTemplate}
                  onChange={(e) =>
                    setStarterTemplate(e.target.value as "empty" | "fmcg" | "hardware")
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm text-gray-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value="empty">Empty</option>
                  <option value="fmcg">FMCG Wholesale</option>
                  <option value="hardware">Hardware Wholesale</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50"
              >
                {saving ? "Creating..." : "Create Workspace"}
              </button>
            </div>
          </form>
        ) : (
          <div className="p-5 space-y-2.5 max-h-96 overflow-y-auto">
            {businesses.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between p-3 rounded-xl bg-[#0D1117] border border-gray-800"
              >
                <div>
                  <div className="text-sm font-medium text-gray-100">
                    {b.name} {b.id === activeBusinessId && <span className="text-xs text-emerald-400">(Active)</span>}
                  </div>
                  <div className="text-xs font-mono text-gray-500">
                    {b.city || "—"} · {b.gstin || "No GSTIN"}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleRename(b)}
                    className="px-2.5 py-1 text-xs rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-200"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(b)}
                    className="px-2.5 py-1 text-xs rounded-lg bg-rose-950/60 hover:bg-rose-900/60 text-rose-300 border border-rose-900/60"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
