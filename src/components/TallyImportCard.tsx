"use client";

import { useState, useRef } from "react";

interface ImportedSummary {
  parties: Array<{ name: string; aliases: string[] }>;
  skus: Array<{ name: string; aliases: string[]; unit: string }>;
}

interface TallyImportCardProps {
  onMutated: () => Promise<void>;
  onToast: (msg: string) => void;
  onRunVoiceTranscript: (transcript: string) => void;
}

export function TallyImportCard({
  onMutated,
  onToast,
  onRunVoiceTranscript,
}: TallyImportCardProps) {
  const [importing, setImporting] = useState(false);
  const [summary, setSummary] = useState<ImportedSummary | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const runImport = async (payload: { useSample?: boolean; xml?: string }) => {
    setImporting(true);
    try {
      const res = await fetch("/api/import/tally-master", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        const details: ImportedSummary = data.importedDetails || {
          parties: [],
          skus: [],
        };
        setSummary(details);
        onToast(
          `Imported ${data.imported?.parties || 0} parties and ${
            data.imported?.skus || 0
          } SKUs with auto-aliases`
        );
        await onMutated();
      } else {
        onToast(data.error || "Import failed");
      }
    } finally {
      setImporting(false);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const xml = await file.text();
    await runImport({ xml });
    if (fileRef.current) fileRef.current.value = "";
  };

  const testVoicePrompt = (() => {
    const pName = summary?.parties[0]?.name || "Patel Wholesale";
    const s = summary?.skus[0];
    const sName = s?.aliases[1] || s?.name || "Surf Excel";
    const unit = s?.unit || "peti";
    return `${pName} ko 4 ${unit} ${sName} bill kar do`;
  })();

  return (
    <div className="rounded-2xl bg-[#111620] border border-gray-800 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-100">
            1-Click Tally Master XML Importer
          </h3>
          <p className="text-xs text-gray-500">
            Upload TallyPrime Master XML or load sample masters — auto-generates Hinglish voice aliases immediately
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".xml,text/xml,application/xml"
            onChange={handleFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={importing}
            onClick={() => fileRef.current?.click()}
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#151B24] hover:bg-gray-800 border border-gray-700 text-gray-200 transition"
          >
            Upload Tally .XML
          </button>
          <button
            type="button"
            disabled={importing}
            onClick={() => runImport({ useSample: true })}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition disabled:opacity-50"
          >
            {importing ? "Importing..." : "Import Sample Tally Master XML"}
          </button>
        </div>
      </div>

      {summary && (summary.parties.length > 0 || summary.skus.length > 0) && (
        <div className="rounded-xl bg-emerald-950/30 border border-emerald-800/60 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 text-xs">
            <div className="text-emerald-300 font-semibold">
              Imported into Active Workspace:
            </div>
            {summary.parties.map((p) => (
              <div key={p.name} className="text-gray-200">
                Party: <strong>{p.name}</strong> · aliases:{" "}
                <span className="font-mono text-emerald-300/90">
                  {p.aliases.join(", ")}
                </span>
              </div>
            ))}
            {summary.skus.map((s) => (
              <div key={s.name} className="text-gray-200">
                SKU: <strong>{s.name}</strong> · aliases:{" "}
                <span className="font-mono text-emerald-300/90">
                  {s.aliases.join(", ")}
                </span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onRunVoiceTranscript(testVoicePrompt)}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-400 text-gray-950 transition shrink-0"
          >
            Test Voice Bill on Imported Item
          </button>
        </div>
      )}
    </div>
  );
}
