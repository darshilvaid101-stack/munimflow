"use client";

import { useState } from "react";
import type { BusinessProfile, KPIs } from "@/lib/types";

export type UILanguage = "hinglish" | "hindi" | "english";

interface TopBarProps {
  activeBusiness: BusinessProfile;
  businesses: BusinessProfile[];
  kpis: KPIs;
  language: UILanguage;
  onLanguageChange: (lang: UILanguage) => void;
  onSwitchBusiness: (id: string) => Promise<void>;
  onOpenBusinessModal: () => void;
  onResetDemo: () => Promise<void>;
}

function fmtINR(n: number): string {
  return Math.round(n).toLocaleString("en-IN");
}

export function TopBar({
  activeBusiness,
  businesses,
  kpis,
  language,
  onLanguageChange,
  onSwitchBusiness,
  onOpenBusinessModal,
  onResetDemo,
}: TopBarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [enginePopover, setEnginePopover] = useState(false);

  const profitMarginPct =
    kpis.todaySales > 0
      ? ((kpis.todayGrossProfit / kpis.todaySales) * 100).toFixed(1)
      : "0.0";

  return (
    <header className="border-b border-gray-800 bg-[#0D1117]">
      <div className="max-w-7xl mx-auto px-4 py-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-bold text-sm">
                M
              </div>
              <span className="text-lg font-semibold tracking-tight text-gray-50">
                MunimFlow
              </span>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setDropdownOpen((v) => !v)}
                className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#151B24] border border-gray-800 hover:border-gray-700 text-left transition"
              >
                <div>
                  <div className="text-xs font-semibold text-gray-100 flex items-center gap-2">
                    <span>
                      {activeBusiness.name}
                      {activeBusiness.city ? `, ${activeBusiness.city}` : ""}
                    </span>
                    <span className="text-[11px] font-mono text-gray-400">
                      • {activeBusiness.gstin || "No GSTIN"} (State {activeBusiness.stateCode})
                    </span>
                  </div>
                </div>
                <span className="text-gray-500 text-xs">▾</span>
              </button>

              {dropdownOpen && (
                <div className="absolute left-0 mt-2 w-80 rounded-xl bg-[#151B24] border border-gray-700 shadow-2xl z-50 overflow-hidden">
                  <div className="px-3 py-2 border-b border-gray-800 text-[11px] uppercase tracking-wider text-gray-500">
                    Business Workspaces
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-gray-800/70">
                    {businesses.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={async () => {
                          setDropdownOpen(false);
                          if (b.id !== activeBusiness.id) {
                            await onSwitchBusiness(b.id);
                          }
                        }}
                        className={`w-full px-3 py-2.5 text-left hover:bg-gray-800/60 transition flex items-center justify-between ${
                          b.id === activeBusiness.id ? "bg-emerald-950/30" : ""
                        }`}
                      >
                        <div>
                          <div className="text-sm font-medium text-gray-100">
                            {b.name}
                            {b.city ? `, ${b.city}` : ""}
                          </div>
                          <div className="text-xs font-mono text-gray-500">
                            {b.gstin || "Unregistered"} · State {b.stateCode}
                          </div>
                        </div>
                        {b.id === activeBusiness.id && (
                          <span className="text-xs text-emerald-400 font-medium">Active</span>
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="p-2 border-t border-gray-800 flex gap-2 bg-[#111620]">
                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        onOpenBusinessModal();
                      }}
                      className="flex-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition"
                    >
                      + Create New Business
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        onOpenBusinessModal();
                      }}
                      className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700 transition"
                    >
                      Manage
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-[#151B24] border border-gray-800 p-0.5">
              {(
                [
                  { id: "hinglish", label: "Hinglish" },
                  { id: "hindi", label: "हिंदी" },
                  { id: "english", label: "English" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onLanguageChange(opt.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition ${
                    language === opt.id
                      ? "bg-gray-800 text-gray-50 border border-gray-700"
                      : "text-gray-400 hover:text-gray-200"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setEnginePopover((v) => !v)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition ${
                  kpis.llmKeyConfigured
                    ? "bg-emerald-950/40 text-emerald-300 border-emerald-800/70"
                    : "bg-[#151B24] text-gray-300 border-gray-800 hover:border-gray-700"
                }`}
              >
                {kpis.llmKeyConfigured ? "LLM Enhanced" : "Local Voice Engine • Zero-Key"}
              </button>
              {enginePopover && (
                <div className="absolute right-0 mt-2 w-72 p-3 rounded-xl bg-[#151B24] border border-gray-700 shadow-2xl text-xs text-gray-300 z-50">
                  {kpis.llmKeyConfigured
                    ? "Optional GEMINI_API_KEY / OPENAI_API_KEY detected — hybrid LLM extraction active with deterministic finance guardrails."
                    : "Optional GEMINI_API_KEY / OPENAI_API_KEY not set — running local multilingual NLP"}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onResetDemo}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#151B24] hover:bg-rose-950/40 text-gray-300 hover:text-rose-300 border border-gray-800 hover:border-rose-900/60 transition"
            >
              Reset Demo
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[#151B24] border border-gray-800 px-4 py-3">
            <div className="text-[11px] uppercase tracking-wider text-gray-400">
              Today&apos;s Sales
            </div>
            <div className="text-xl font-bold font-mono text-gray-50 mt-0.5">
              ₹{fmtINR(kpis.todaySales)}
            </div>
          </div>

          <div className="rounded-xl bg-[#151B24] border border-gray-800 px-4 py-3">
            <div className="text-[11px] uppercase tracking-wider text-gray-400">
              Today&apos;s Gross Profit
            </div>
            <div className="text-xl font-bold font-mono text-emerald-400 mt-0.5 flex items-baseline gap-2">
              <span>₹{fmtINR(kpis.todayGrossProfit)}</span>
              <span className="text-xs font-sans font-medium text-emerald-300/80">
                {profitMarginPct}% margin
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[#151B24] border border-gray-800 px-4 py-3">
            <div className="text-[11px] uppercase tracking-wider text-gray-400">
              Pending Udhaar
            </div>
            <div className="text-xl font-bold font-mono text-amber-400 mt-0.5">
              ₹{fmtINR(kpis.pendingUdhaar)}
            </div>
          </div>

          <div className="rounded-xl bg-[#151B24] border border-gray-800 px-4 py-3">
            <div className="text-[11px] uppercase tracking-wider text-gray-400">
              Evening Time Reclaimed
            </div>
            <div className="text-xl font-bold text-gray-50 mt-0.5">
              {kpis.minutesReclaimed} mins saved today
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
