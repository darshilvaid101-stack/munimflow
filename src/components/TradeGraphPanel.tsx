"use client";

import type { BusinessWorkspace } from "@/lib/types";

interface TradeGraphPanelProps {
  workspace: BusinessWorkspace;
  onRunVoiceTranscript: (transcript: string) => void;
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-IN");
}

export function TradeGraphPanel({
  workspace,
  onRunVoiceTranscript,
}: TradeGraphPanelProps) {
  const memories = workspace.learnedMemories;
  const rateCards = workspace.rateCards;

  return (
    <div className="rounded-2xl bg-[#111620] border border-gray-800 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-100">
            Living Vernacular Trade Graph
          </h3>
          <p className="text-xs text-gray-500">
            Voice-taught slang aliases and party-specific rate cards persisted across sessions
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onRunVoiceTranscript("Lal dabba matlab Amul Butter hai")}
            className="px-2.5 py-1 text-xs rounded-lg bg-[#151B24] hover:bg-gray-800 border border-gray-700 text-gray-300 transition"
          >
            Try: &ldquo;Lal dabba matlab Amul Butter hai&rdquo;
          </button>
          <button
            type="button"
            onClick={() => onRunVoiceTranscript("Balaji ka Fortune rate 1650 fix kar do")}
            className="px-2.5 py-1 text-xs rounded-lg bg-[#151B24] hover:bg-gray-800 border border-gray-700 text-gray-300 transition"
          >
            Try: &ldquo;Balaji ka Fortune rate 1650 fix kar do&rdquo;
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-xl bg-[#0D1117] border border-gray-800 p-4 space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            Voice-Taught Memories ({memories.length})
          </div>
          {memories.length === 0 ? (
            <p className="text-xs text-gray-500">
              No voice-taught memories yet. Click a prompt above or dictate an alias/rate rule.
            </p>
          ) : (
            <div className="space-y-2">
              {memories.map((m) => (
                <div
                  key={m.id}
                  className="p-2.5 rounded-lg bg-[#151B24] border border-gray-800 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="text-gray-100">
                      &ldquo;{m.spokenPhrase}&rdquo; →{" "}
                      <strong className="text-emerald-300">{m.targetName}</strong>
                      {m.kind === "RATE" ? ` (₹${m.value})` : ""}
                    </div>
                    <div className="text-[10px] text-gray-500 mt-0.5">
                      {new Date(m.learnedAt).toLocaleString("en-IN")}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 text-[10px] rounded-full bg-emerald-950/60 text-emerald-300 border border-emerald-800/70 shrink-0">
                    Learned via Voice
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-[#0D1117] border border-gray-800 p-4 space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            Custom Party Rate Cards ({rateCards.length})
          </div>
          {rateCards.length === 0 ? (
            <p className="text-xs text-gray-500">No custom party rates configured.</p>
          ) : (
            <div className="space-y-2">
              {rateCards.map((rc) => {
                const party = workspace.parties.find((p) => p.id === rc.partyId);
                const sku = workspace.skus.find((s) => s.id === rc.skuId);
                if (!party || !sku) return null;
                return (
                  <div
                    key={`${rc.partyId}-${rc.skuId}`}
                    className="p-2.5 rounded-lg bg-[#151B24] border border-gray-800 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-medium text-gray-100">{party.name}</div>
                      <div className="text-gray-400">{sku.name}</div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="text-emerald-400 font-semibold">₹{fmt(rc.rate)}</div>
                      <div className="text-[10px] text-gray-500 line-through">
                        ₹{fmt(sku.defaultRate)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
