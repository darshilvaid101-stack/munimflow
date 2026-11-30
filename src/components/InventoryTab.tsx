"use client";

import { useState } from "react";
import type { BusinessWorkspace, SKU } from "@/lib/types";
import { TallyImportCard } from "./TallyImportCard";
import { TradeGraphPanel } from "./TradeGraphPanel";

interface InventoryTabProps {
  workspace: BusinessWorkspace;
  onMutated: () => Promise<void>;
  onToast: (msg: string) => void;
  onRunVoiceTranscript: (transcript: string) => void;
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-IN");
}

export function InventoryTab({
  workspace,
  onMutated,
  onToast,
  onRunVoiceTranscript,
}: InventoryTabProps) {
  const skus = workspace.skus;
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SKU | null>(null);
  const [name, setName] = useState("");
  const [hsn, setHsn] = useState("");
  const [unit, setUnit] = useState("peti");
  const [costPrice, setCostPrice] = useState("");
  const [defaultRate, setDefaultRate] = useState("");
  const [minMarginPct, setMinMarginPct] = useState("5");
  const [gstPct, setGstPct] = useState("12");
  const [stock, setStock] = useState("25");
  const [reorderLevel, setReorderLevel] = useState("8");
  const [aliasesText, setAliasesText] = useState("");
  const [saving, setSaving] = useState(false);

  const openAdd = () => {
    setEditing(null);
    setName("");
    setHsn("");
    setUnit("peti");
    setCostPrice("");
    setDefaultRate("");
    setMinMarginPct("5");
    setGstPct("12");
    setStock("25");
    setReorderLevel("8");
    setAliasesText("");
    setModalOpen(true);
  };

  const openEdit = (s: SKU) => {
    setEditing(s);
    setName(s.name);
    setHsn(s.hsn);
    setUnit(s.unit);
    setCostPrice(String(s.costPrice));
    setDefaultRate(String(s.defaultRate));
    setMinMarginPct(String(s.minMarginPct));
    setGstPct(String(s.gstPct));
    setStock(String(s.stock));
    setReorderLevel(String(s.reorderLevel));
    setAliasesText(s.vernacularAliases.join(", "));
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
      hsn: hsn.trim() || "0000",
      unit: unit.trim().toLowerCase() || "peti",
      costPrice: Number(costPrice) || 100,
      defaultRate: Number(defaultRate) || 120,
      minMarginPct: Number(minMarginPct) || 5,
      gstPct: Number(gstPct) || 0,
      stock: Number(stock) || 0,
      reorderLevel: Number(reorderLevel) || 5,
      vernacularAliases: aliases.length > 0 ? aliases : [name.trim().toLowerCase()],
    };

    if (editing) {
      await fetch(`/api/skus/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      onToast(`Updated ${payload.name}`);
    } else {
      await fetch("/api/skus", {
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

  const handleDelete = async (s: SKU) => {
    if (!window.confirm(`Delete product "${s.name}"?`)) return;
    await fetch(`/api/skus/${s.id}`, { method: "DELETE" });
    onToast(`Deleted ${s.name}`);
    await onMutated();
  };

  return (
    <div className="space-y-4">
      <TallyImportCard
        onMutated={onMutated}
        onToast={onToast}
        onRunVoiceTranscript={onRunVoiceTranscript}
      />

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-gray-100">
            Inventory & Vernacular Trade Graph
          </h2>
          <p className="text-xs text-gray-500">
            SKUs, landing costs, margin floors, GST slabs, and spoken vernacular aliases
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition"
        >
          + Add Product
        </button>
      </div>

      <div className="rounded-2xl bg-[#111620] border border-gray-800 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-gray-800 text-[11px] uppercase tracking-wider text-gray-500">
              <th className="py-3 px-4">SKU & Vernacular Aliases</th>
              <th className="py-3 px-3">HSN</th>
              <th className="py-3 px-3 text-right">Cost</th>
              <th className="py-3 px-3 text-right">Default Rate</th>
              <th className="py-3 px-3 text-center">Min Margin</th>
              <th className="py-3 px-3 text-center">GST</th>
              <th className="py-3 px-3 text-center">Live Stock</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800/70">
            {skus.map((s) => {
              const isLow = s.stock <= s.reorderLevel;
              return (
                <tr key={s.id} className="hover:bg-gray-900/40">
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-gray-100">{s.name}</div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {s.vernacularAliases.map((a) => (
                        <span
                          key={a}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-300 border border-gray-700"
                        >
                          {a}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono text-xs text-gray-400">{s.hsn}</td>
                  <td className="py-3 px-3 text-right font-mono text-gray-300">
                    ₹{fmt(s.costPrice)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-gray-100">
                    ₹{fmt(s.defaultRate)}
                  </td>
                  <td className="py-3 px-3 text-center font-mono text-xs text-emerald-400">
                    {s.minMarginPct}%
                  </td>
                  <td className="py-3 px-3 text-center font-mono text-xs text-gray-400">
                    {s.gstPct}%
                  </td>
                  <td className="py-3 px-3 text-center">
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full border font-mono ${
                        isLow
                          ? "bg-amber-950/60 text-amber-300 border-amber-800/70"
                          : "bg-emerald-950/50 text-emerald-300 border-emerald-800/70"
                      }`}
                    >
                      {s.stock} {s.unit}
                      {isLow ? " (Low)" : ""}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      className="px-2.5 py-1 text-xs rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-200"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(s)}
                      className="px-2.5 py-1 text-xs rounded-lg bg-rose-950/50 hover:bg-rose-900/60 text-rose-300 border border-rose-900/60"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
            {skus.length === 0 && (
              <tr>
                <td colSpan={8} className="py-8 text-center text-gray-500 text-sm">
                  No products yet. Add one via &ldquo;+ Add Product&rdquo; or dictate in the Voice Cockpit.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <TradeGraphPanel
        workspace={workspace}
        onRunVoiceTranscript={onRunVoiceTranscript}
      />

      {modalOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md rounded-2xl bg-[#111620] border border-gray-800 p-5 space-y-3"
          >
            <h3 className="text-base font-semibold text-gray-100">
              {editing ? `Edit ${editing.name}` : "Add New Product"}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs text-gray-400 mb-1">Product Name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm text-gray-100"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">HSN</label>
                <input
                  value={hsn}
                  onChange={(e) => setHsn(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm font-mono text-gray-100"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Unit</label>
                <input
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm text-gray-100"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Cost Price (₹)</label>
                <input
                  type="number"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm font-mono text-gray-100"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Default Rate (₹)</label>
                <input
                  type="number"
                  value={defaultRate}
                  onChange={(e) => setDefaultRate(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm font-mono text-gray-100"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Min Margin %</label>
                <input
                  type="number"
                  value={minMarginPct}
                  onChange={(e) => setMinMarginPct(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm font-mono text-gray-100"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">GST %</label>
                <input
                  type="number"
                  value={gstPct}
                  onChange={(e) => setGstPct(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm font-mono text-gray-100"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Stock</label>
                <input
                  type="number"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm font-mono text-gray-100"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Reorder Level</label>
                <input
                  type="number"
                  value={reorderLevel}
                  onChange={(e) => setReorderLevel(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-gray-700 text-sm font-mono text-gray-100"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-gray-400 mb-1">
                  Vernacular Aliases (comma-separated)
                </label>
                <input
                  value={aliasesText}
                  onChange={(e) => setAliasesText(e.target.value)}
                  placeholder="tel, fortune, sunflower oil"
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
                {saving ? "Saving..." : "Save Product"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
