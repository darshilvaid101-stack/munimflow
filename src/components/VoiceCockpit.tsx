"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import type {
  BusinessWorkspace,
  DraftEvaluation,
  DraftInvoice,
  Invoice,
  VoiceParseResult,
} from "@/lib/types";
import type { UILanguage } from "./TopBar";
import { DraftCard } from "./DraftCard";

export type CockpitExternalCommand =
  | { id: number; type: "TRANSCRIPT"; text: string }
  | {
      id: number;
      type: "HYDRATE_DRAFT";
      draft: DraftInvoice;
      evaluation: DraftEvaluation;
    };

interface VoiceCockpitProps {
  workspace: BusinessWorkspace;
  language: UILanguage;
  externalCommand?: CockpitExternalCommand | null;
  onStateMutated: () => Promise<void>;
  onToast: (msg: string) => void;
  onOpenPdf: (inv: Invoice) => void;
  onOpenWhatsApp: (inv: Invoice) => void;
}

const JUDGE_SCENARIOS = [
  {
    label: "Compound + Credit/Stock Alert",
    text: "Sharma ji ne 15,000 UPI bheja hai, woh jama karo, aur 20 peti... sorry, 25 peti Fortune oil aur 8 dabba Amul butter unke purane rate pe bill kar do",
  },
  {
    label: "Voice Edit (Fix & COD)",
    text: "Amul 6 kar do, Cash on Delivery mark karo",
  },
  {
    label: "Margin Floor Catch",
    text: "Balaji ko 10 peti Fortune oil 10 percent discount pe bill kar do",
  },
  {
    label: 'Ambiguous Party ("Gupta ji")',
    text: "Gupta ji ka 15 bundle pipe bhej do",
  },
  {
    label: 'Teach Alias ("Lal dabba")',
    text: "Lal dabba matlab Amul Butter hai",
  },
  {
    label: "Sales Return (Credit Note)",
    text: "Sharma ji ke 2 peti Fortune oil wapas aaye, credit note bana do",
  },
  {
    label: "Voice BI Query",
    text: "Aaj ka total sale, profit aur sabse zyada udhaar kiska hai?",
  },
  {
    label: "Batch Approve Safe Inbox",
    text: "Sab safe orders approve kar do",
  },
  {
    label: "Udhaar Recovery Batch",
    text: "Jin logon ka 15 din se zyada baaki hai unko reminder bhej do",
  },
];

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function VoiceCockpit({
  workspace,
  language,
  externalCommand,
  onStateMutated,
  onToast,
  onOpenPdf,
  onOpenWhatsApp,
}: VoiceCockpitProps) {
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [running, setRunning] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<VoiceParseResult | null>(null);
  const [activeDraft, setActiveDraft] = useState<DraftInvoice | null>(null);
  const [lastConfirmedInvoice, setLastConfirmedInvoice] = useState<Invoice | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    if (!win.SpeechRecognition && !win.webkitSpeechRecognition) {
      setSpeechSupported(false);
    }
    inputRef.current?.focus();
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!ttsEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = language === "hindi" ? "hi-IN" : "en-IN";
        const voices = window.speechSynthesis.getVoices();
        const preferred = voices.find((v) =>
          v.lang.toLowerCase().startsWith(language === "hindi" ? "hi" : "en-in")
        );
        if (preferred) utter.voice = preferred;
        window.speechSynthesis.speak(utter);
      } catch {
        /* ignore speech synthesis unavailability */
      }
    },
    [ttsEnabled, language]
  );

  const confirmResult = useCallback(
    async (resToConfirm: VoiceParseResult) => {
      setConfirming(true);
      try {
        if (resToConfirm.draft) {
          const draftPayload: DraftInvoice = {
            type: resToConfirm.draft.invoice.type,
            partyId: resToConfirm.draft.invoice.partyId,
            lines: resToConfirm.draft.invoice.lines.map((l) => ({
              skuId: l.skuId,
              qty: l.qty,
              unitPrice: l.unitPrice,
              discountPct: l.discountPct,
            })),
            paymentMode: resToConfirm.draft.invoice.paymentMode,
            rawTranscript: resToConfirm.rawInput,
          };

          if (resToConfirm.inlinePayment && resToConfirm.partyId) {
            await fetch("/api/actions/confirm", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                type: "COMMIT_PAYMENT",
                payment: {
                  partyId: resToConfirm.partyId,
                  amount: resToConfirm.inlinePayment.amount,
                  mode: resToConfirm.inlinePayment.mode,
                },
              }),
            });
          }

          const res = await fetch("/api/actions/confirm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type:
                draftPayload.type === "CREDIT_NOTE"
                  ? "COMMIT_CREDIT_NOTE"
                  : "COMMIT_INVOICE",
              draftInvoice: draftPayload,
            }),
          });
          const data = await res.json();
          if (data.invoice) {
            setLastConfirmedInvoice(data.invoice as Invoice);
          }
          onToast(data.summary || "Committed!");
        } else if (resToConfirm.intent === "TEACH_MEMORY" && resToConfirm.teachMemory) {
          const tm = resToConfirm.teachMemory;
          const res = await fetch("/api/actions/confirm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "COMMIT_TEACH_MEMORY",
              teachMemory: {
                kind: tm.kind,
                spokenPhrase: tm.phrase,
                targetType: resToConfirm.partyId ? "PARTY" : "SKU",
                targetId:
                  tm.kind === "RATE" && resToConfirm.partyId
                    ? `${resToConfirm.partyId}::${tm.value}`
                    : String(tm.value),
                targetName: tm.targetName,
                value: tm.value,
              },
            }),
          });
          const data = await res.json();
          onToast(data.summary || "Memory saved!");
        } else if (resToConfirm.intent === "CREATE_ENTITY" && resToConfirm.createEntity) {
          const res = await fetch("/api/actions/confirm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "COMMIT_CREATE_ENTITY",
              createEntity: resToConfirm.createEntity,
            }),
          });
          const data = await res.json();
          onToast(data.summary || "Entity created!");
        } else if (
          resToConfirm.intent === "UDHAAR_RECOVERY" &&
          resToConfirm.recoveryFilter
        ) {
          const res = await fetch("/api/actions/confirm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "COMMIT_BULK_REMINDER",
              recoveryFilter: {
                minOverdueDays: resToConfirm.recoveryFilter.minOverdueDays,
                tone: resToConfirm.recoveryFilter.tone,
              },
            }),
          });
          const data = await res.json();
          onToast(data.summary || "Reminders queued!");
        } else if (
          resToConfirm.intent === "BATCH_INBOX_APPROVE" &&
          resToConfirm.batchApproveIds
        ) {
          const res = await fetch("/api/actions/confirm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "COMMIT_BATCH_APPROVE",
              batchOrderIds: resToConfirm.batchApproveIds,
            }),
          });
          const data = await res.json();
          onToast(data.summary || "Safe orders approved!");
        } else if (
          resToConfirm.intent === "COMPOUND_ORDER" &&
          resToConfirm.inlinePayment &&
          resToConfirm.partyId
        ) {
          const res = await fetch("/api/actions/confirm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "COMMIT_PAYMENT",
              payment: {
                partyId: resToConfirm.partyId,
                amount: resToConfirm.inlinePayment.amount,
                mode: resToConfirm.inlinePayment.mode,
              },
            }),
          });
          const data = await res.json();
          onToast(data.summary || "Payment recorded!");
        }

        setResult(null);
        setActiveDraft(null);
        setInput("");
        await onStateMutated();
      } finally {
        setConfirming(false);
      }
    },
    [onStateMutated, onToast]
  );

  const runTranscript = useCallback(
    async (transcript: string, selectedPartyId?: string) => {
      const clean = transcript.trim();
      if (!clean) return;
      setRunning(true);
      try {
        const res = await fetch("/api/voice/parse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transcript: clean,
            currentDraft: activeDraft,
            selectedPartyId,
          }),
        });
        const data = (await res.json()) as VoiceParseResult;

        if (data.intent === "CANCEL_DRAFT") {
          setResult(null);
          setActiveDraft(null);
          setInput("");
          onToast("Draft cancelled");
          return;
        }

        if (data.intent === "CONFIRM_DRAFT" && data.draft) {
          await confirmResult(data);
          return;
        }

        setResult(data);
        setLastConfirmedInvoice(null);
        if (data.draft) {
          setActiveDraft({
            type: data.draft.invoice.type,
            partyId: data.draft.invoice.partyId,
            lines: data.draft.invoice.lines.map((l) => ({
              skuId: l.skuId,
              qty: l.qty,
              unitPrice: l.unitPrice,
              discountPct: l.discountPct,
            })),
            paymentMode: data.draft.invoice.paymentMode,
            rawTranscript: data.rawInput,
          });
        }
        speak(data.responseText[language]);
        if (data.status === "LOW_CONFIDENCE") {
          inputRef.current?.focus();
        }
      } finally {
        setRunning(false);
      }
    },
    [activeDraft, confirmResult, language, onToast, speak]
  );

  const startListening = useCallback(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setSpeechSupported(false);
      inputRef.current?.focus();
      return;
    }

    const rec = new Rec();
    rec.lang = language === "hindi" ? "hi-IN" : "en-IN";
    rec.interimResults = true;
    rec.continuous = false;

    let finalStr = "";
    rec.onresult = (ev) => {
      let combined = "";
      for (let i = 0; i < ev.results.length; i++) {
        combined += ev.results[i][0].transcript;
      }
      finalStr = combined;
      setInput(combined);
    };
    rec.onerror = () => {
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
      if (finalStr.trim()) {
        runTranscript(finalStr);
      }
    };

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }, [language, runTranscript]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setListening(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || tag === "button") return;
      e.preventDefault();
      if (!listening) startListening();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || tag === "button") return;
      if (listening) stopListening();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [listening, startListening, stopListening]);

  useEffect(() => {
    if (!externalCommand) return;
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (externalCommand.type === "TRANSCRIPT") {
      setInput(externalCommand.text);
      runTranscript(externalCommand.text);
    } else if (externalCommand.type === "HYDRATE_DRAFT") {
      const { draft, evaluation } = externalCommand;
      setActiveDraft(draft);
      setInput("");
      setResult({
        status: "OK",
        intent: "REFINE_DRAFT",
        engineMode: "local",
        partyId: draft.partyId,
        partyName: evaluation.invoice.partyName,
        paymentMode: draft.paymentMode,
        draft: evaluation,
        selfCorrections: [],
        responseText: {
          hinglish: `${evaluation.invoice.partyName} ka inbox draft load ho gaya hai — voice se edit ya confirm karein.`,
          hindi: `${evaluation.invoice.partyName} का इनबॉक्स ड्राफ्ट लोड हो गया है — बोलकर एडिट या कन्फर्म करें।`,
          english: `Loaded inbox draft for ${evaluation.invoice.partyName} — edit by voice or confirm.`,
        },
        normalizedInput: draft.rawTranscript,
        rawInput: draft.rawTranscript,
      });
      setTimeout(() => inputRef.current?.focus(), 200);
    }
  }, [externalCommand, runTranscript]);

  const activeParty = result?.partyId
    ? workspace.parties.find((p) => p.id === result.partyId)
    : undefined;

  const placeholder =
    language === "hindi"
      ? "Wispr Flow से बोलें या टाइप करें: शर्मा जी को 10 पेटी पार्ले जी बिल कर दो..."
      : language === "english"
        ? "Dictate with Wispr Flow or type: Bill 10 peti Fortune oil to Sharma Traders..."
        : "Wispr Flow se bolein ya type karein: Sharma ji ko 10 peti Fortune oil bhej do...";

  return (
    <section className="space-y-4">
      <div className="rounded-2xl bg-[#111620] border border-gray-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={listening ? stopListening : startListening}
            className={`px-4 py-3 rounded-xl font-medium text-xs flex items-center gap-2.5 border transition ${
              listening
                ? "bg-rose-600 border-rose-500 text-white"
                : "bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-white"
            }`}
          >
            <span className="text-sm">{listening ? "■" : "●"}</span>
            <span>{listening ? "Listening..." : "Push to Talk"}</span>
            {listening && (
              <span className="flex items-end gap-0.5 h-3">
                <span className="w-0.5 h-2 bg-white animate-pulse" />
                <span className="w-0.5 h-3 bg-white animate-pulse" />
                <span className="w-0.5 h-1.5 bg-white animate-pulse" />
              </span>
            )}
          </button>

          <form
            className="flex-1 min-w-[260px] flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              runTranscript(input);
            }}
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={placeholder}
              className="flex-1 px-4 py-3 rounded-xl bg-[#0D1117] border border-gray-700 text-sm text-gray-100 placeholder:text-gray-500 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={running || !input.trim()}
              className="px-5 py-3 rounded-xl bg-gray-100 hover:bg-white text-gray-950 font-semibold text-xs transition disabled:opacity-40"
            >
              {running ? "Parsing..." : "Run"}
            </button>
          </form>

          <button
            type="button"
            onClick={() => setTtsEnabled((v) => !v)}
            className={`px-3 py-3 rounded-xl text-xs font-medium border transition ${
              ttsEnabled
                ? "bg-[#151B24] text-emerald-300 border-emerald-800/70"
                : "bg-[#0D1117] text-gray-500 border-gray-800"
            }`}
          >
            {ttsEnabled ? "Audio On" : "Audio Muted"}
          </button>
        </div>

        {!speechSupported && (
          <div className="text-xs text-amber-300/90 bg-amber-950/30 border border-amber-900/50 rounded-lg px-3 py-2">
            Browser SpeechRecognition is unavailable here — use your Wispr Flow hotkey or type directly above.
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] uppercase tracking-wider text-gray-500 mr-1">
            Quick Judge Scenarios:
          </span>
          {JUDGE_SCENARIOS.map((sc) => (
            <button
              key={sc.label}
              type="button"
              onClick={() => {
                setInput(sc.text);
                runTranscript(sc.text);
              }}
              className="px-2.5 py-1 rounded-lg bg-[#151B24] hover:bg-gray-800 border border-gray-800 hover:border-gray-700 text-xs text-gray-300 transition"
            >
              {sc.label}
            </button>
          ))}
        </div>
      </div>

      {lastConfirmedInvoice && !result && (
        <div className="rounded-xl bg-emerald-950/40 border border-emerald-800/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-emerald-200">
            <strong className="font-mono">{lastConfirmedInvoice.invoiceNumber}</strong> generated for{" "}
            <strong>{lastConfirmedInvoice.partyName}</strong> (₹
            {Math.round(lastConfirmedInvoice.grandTotal).toLocaleString("en-IN")})
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenPdf(lastConfirmedInvoice)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-gray-100 hover:bg-white text-gray-950 transition"
            >
              View GST PDF
            </button>
            <button
              type="button"
              onClick={() => onOpenWhatsApp(lastConfirmedInvoice)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition"
            >
              Open WhatsApp + UPI Dispatch
            </button>
            <button
              type="button"
              onClick={() => setLastConfirmedInvoice(null)}
              className="px-2 py-1 text-xs text-gray-400 hover:text-gray-200"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {result && (
        <div className="space-y-3">
          <div className="rounded-xl bg-[#151B24] border border-gray-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => speak(result.responseText[language])}
                className="px-2.5 py-1 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs text-gray-200 border border-gray-700"
              >
                Replay
              </button>
              <p className="text-sm text-gray-100">{result.responseText[language]}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {result.selfCorrections.map((sc, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 text-[11px] rounded-full bg-amber-950/50 text-amber-300 border border-amber-800/70"
                >
                  Self-corrected: {sc.from} → {sc.to}
                </span>
              ))}
              {result.rawInput !== result.normalizedInput && /[\u0900-\u097F]/.test(result.rawInput) && (
                <span className="px-2 py-0.5 text-[11px] rounded-full bg-gray-800 text-gray-300 border border-gray-700">
                  Devanagari Normalized
                </span>
              )}
              {result.draft && (
                <span className="px-2 py-0.5 text-[11px] rounded-full bg-emerald-950/50 text-emerald-300 border border-emerald-800/70">
                  Deterministic GST
                </span>
              )}
              <span className="px-2 py-0.5 text-[11px] rounded-full bg-gray-800 text-gray-400 border border-gray-700">
                {result.engineMode === "llm" ? "LLM Enhanced" : "Local Zero-Key Engine"}
              </span>
            </div>
          </div>

          {result.status === "LOW_CONFIDENCE" && (
            <div className="rounded-xl bg-amber-950/40 border border-amber-800/70 px-4 py-3 text-sm text-amber-200">
              Shor zyada tha, awaaz clear nahi aayi — edit the command box above or click a scenario chip.
            </div>
          )}

          {result.status === "NEEDS_CLARIFICATION" && result.disambiguationOptions && (
            <div className="rounded-xl bg-[#111620] border border-amber-800/60 p-4 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                Select Party to Continue
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {result.disambiguationOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => runTranscript(result.rawInput, opt.id)}
                    className="p-3 rounded-xl bg-[#151B24] hover:bg-gray-800 border border-gray-700 hover:border-emerald-500 text-left transition"
                  >
                    <div className="text-sm font-semibold text-gray-100">{opt.name}</div>
                    <div className="text-xs text-gray-400 mt-0.5">{opt.detail}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {result.intent === "BI_QUERY" && result.biAnswer && (
            <div className="rounded-xl bg-[#111620] border border-emerald-800/60 p-4">
              <div className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
                Live Business Intelligence
              </div>
              <div className="text-base text-gray-100 mt-1">{result.biAnswer}</div>
            </div>
          )}

          {result.status === "OK" && (
            <DraftCard
              result={result}
              party={activeParty}
              confirming={confirming}
              onConfirm={() => confirmResult(result)}
              onApplySafeDiscount={async () => {
                await runTranscript("apply max safe discount");
              }}
              onVoiceEdit={() => inputRef.current?.focus()}
              onCancel={() => {
                setResult(null);
                setActiveDraft(null);
              }}
            />
          )}
        </div>
      )}
    </section>
  );
}
