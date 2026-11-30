"use client";

import { useEffect, useState } from "react";
import type { BusinessWorkspace } from "@/lib/types";
import { generateTallyXml, generateGstr1Json, generateGstr1Csv } from "@/lib/compliance";

interface ComplianceExportModalProps {
  mode: "tally" | "gstr1" | null;
  workspace: BusinessWorkspace;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function ComplianceExportModal({
  mode,
  workspace,
  onClose,
  onToast,
}: ComplianceExportModalProps) {
  const [gstrTab, setGstrTab] = useState<"table" | "json">("table");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [mode]);

  if (!mode) return null;

  const tallyXml = mode === "tally" ? generateTallyXml(workspace) : "";
  const gstrJson = mode === "gstr1" ? JSON.stringify(generateGstr1Json(workspace), null, 2) : "";
  const gstrCsv = mode === "gstr1" ? generateGstr1Csv(workspace) : "";
  const csvLines = gstrCsv ? gstrCsv.split("\n").map((r) => r.split(",")) : [];

  const handleCopy = async () => {
    const content = mode === "tally" ? tallyXml : gstrJson;
    await navigator.clipboard.writeText(content);
    setCopied(true);
    onToast("Copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = async (url: string, fallbackName: string) => {
    const res = await fetch(url);
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = fallbackName;
    a.click();
    URL.revokeObjectURL(a.href);
    onToast(`Downloaded ${fallbackName}`);
  };

  return (
    <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-4">
      <div className="w-full max-w-4xl rounded-2xl bg-[#111620] border border-gray-800 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-4 bg-[#0D1117] border-b border-gray-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-gray-100">
              {mode === "tally"
                ? "TallyPrime XML Voucher Inspector"
                : "CA-Ready GSTR-1 Compliance Inspector"}
            </h3>
            <p className="text-xs text-gray-400">
              {mode === "tally"
                ? "Sales, Receipt, and Credit Note vouchers ready for TallyPrime import"
                : "B2B GST summary grouped by Buyer GSTIN, Place of Supply, and HSN"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 text-xs rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700"
            >
              {copied ? "Copied!" : "Copy"}
            </button>
            {mode === "tally" ? (
              <button
                type="button"
                onClick={() => handleDownload("/api/export/tally", "munimflow-tally.xml")}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                Download munimflow-tally.xml
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() =>
                    handleDownload("/api/export/gstr1?format=csv", "munimflow-gstr1.csv")
                  }
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  Download .CSV
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleDownload("/api/export/gstr1?format=json", "munimflow-gstr1.json")
                  }
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#151B24] hover:bg-gray-800 text-gray-100 border border-gray-700"
                >
                  Download .JSON
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1.5 text-xs rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300"
            >
              Close
            </button>
          </div>
        </div>

        {mode === "gstr1" && (
          <div className="px-5 pt-3 flex gap-2 border-b border-gray-800 bg-[#0D1117]">
            <button
              type="button"
              onClick={() => setGstrTab("table")}
              className={`px-3 py-1.5 text-xs font-medium rounded-t-lg ${
                gstrTab === "table"
                  ? "bg-[#111620] text-emerald-400 border border-b-0 border-gray-800"
                  : "text-gray-400 hover:text-gray-200"
              }`}
            >
              B2B Summary Table
            </button>
            <button
              type="button"
              onClick={() => setGstrTab("json")}
              className={`px-3 py-1.5 text-xs font-medium rounded-t-lg ${
                gstrTab === "json"
                  ? "bg-[#111620] text-emerald-400 border border-b-0 border-gray-800"
                  : "text-gray-400 hover:text-gray-200"
              }`}
            >
              Raw GSTN JSON
            </button>
          </div>
        )}

        <div className="p-5 overflow-auto flex-1">
          {mode === "tally" ? (
            <pre className="p-4 rounded-xl bg-[#0D1117] border border-gray-800 text-[11px] font-mono text-emerald-300/90 overflow-x-auto leading-relaxed">
              {tallyXml}
            </pre>
          ) : gstrTab === "json" ? (
            <pre className="p-4 rounded-xl bg-[#0D1117] border border-gray-800 text-[11px] font-mono text-emerald-300/90 overflow-x-auto leading-relaxed">
              {gstrJson}
            </pre>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-800">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#0D1117] border-b border-gray-800 text-[10px] uppercase tracking-wider text-gray-400">
                    {(csvLines[0] || []).map((h, i) => (
                      <th key={i} className="py-2.5 px-3 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/70">
                  {csvLines.slice(1).map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-gray-900/40">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="py-2 px-3 font-mono text-gray-200 whitespace-nowrap">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
