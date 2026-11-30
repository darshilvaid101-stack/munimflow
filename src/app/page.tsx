"use client";

import { useEffect, useState, useCallback } from "react";
import type { BusinessProfile, BusinessWorkspace, Invoice, KPIs } from "@/lib/types";
import { TopBar, type UILanguage } from "@/components/TopBar";
import { BusinessModal } from "@/components/BusinessModal";
import { VoiceCockpit, type CockpitExternalCommand } from "@/components/VoiceCockpit";
import { PartiesTab } from "@/components/PartiesTab";
import { InventoryTab } from "@/components/InventoryTab";
import { VoiceInboxTab } from "@/components/VoiceInboxTab";
import { UdhaarRecoveryTab } from "@/components/UdhaarRecoveryTab";
import { InvoicesComplianceTab } from "@/components/InvoicesComplianceTab";
import { InvoicePdfModal } from "@/components/InvoicePdfModal";
import { WhatsAppModal } from "@/components/WhatsAppModal";

type WorkspaceTab = "parties" | "inbox" | "recovery" | "inventory" | "invoices";

export default function Home() {
  const [workspace, setWorkspace] = useState<BusinessWorkspace | null>(null);
  const [businesses, setBusinesses] = useState<BusinessProfile[]>([]);
  const [activeBusinessId, setActiveBusinessId] = useState("");
  const [kpis, setKpis] = useState<KPIs | null>(null);
  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState<UILanguage>("hinglish");
  const [tab, setTab] = useState<WorkspaceTab>("parties");
  const [bizModalOpen, setBizModalOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [cockpitCmd, setCockpitCmd] = useState<CockpitExternalCommand | null>(null);
  const [pdfInvoice, setPdfInvoice] = useState<Invoice | null>(null);
  const [whatsAppInvoice, setWhatsAppInvoice] = useState<Invoice | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }, []);

  const loadState = useCallback(async () => {
    const res = await fetch("/api/state");
    const data = await res.json();
    setWorkspace(data.state);
    setBusinesses(data.businesses || []);
    setActiveBusinessId(data.activeBusinessId || "");
    setKpis(data.kpis);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B0E14] flex items-center justify-center">
        <div className="text-sm font-medium text-gray-400 animate-pulse">
          Loading MunimFlow OS…
        </div>
      </div>
    );
  }

  if (!workspace || !kpis || businesses.length === 0) {
    return (
      <div className="min-h-screen bg-[#0B0E14] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-[#111620] border border-gray-800 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-bold text-lg mx-auto">
            M
          </div>
          <h1 className="text-xl font-semibold text-gray-50">
            Create Your First Business
          </h1>
          <p className="text-sm text-gray-400">
            Set up a new wholesale workspace or restore the pre-seeded Agarwal Agencies demo.
          </p>
          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setBizModalOpen(true)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition"
            >
              + Create New Business
            </button>
            <button
              type="button"
              onClick={async () => {
                await fetch("/api/reset", { method: "POST" });
                await loadState();
              }}
              className="w-full py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-medium border border-gray-700 transition"
            >
              Restore Demo Workspace
            </button>
          </div>
        </div>
        <BusinessModal
          open={bizModalOpen}
          businesses={businesses}
          activeBusinessId={activeBusinessId}
          onClose={() => setBizModalOpen(false)}
          onCreatedOrUpdated={loadState}
        />
      </div>
    );
  }

  const pendingInboxCount = workspace.inboxOrders.filter(
    (o) => o.status === "PENDING"
  ).length;
  const overdueCount = workspace.parties.filter(
    (p) => p.balance > 0 && p.oldestOverdueDays > p.paymentTermsDays
  ).length;

  const tabs: Array<{ id: WorkspaceTab; label: string; badge?: number }> = [
    { id: "parties", label: "Parties & Credit", badge: workspace.parties.length },
    { id: "inbox", label: "Buyer Voice Inbox", badge: pendingInboxCount },
    { id: "recovery", label: "Udhaar Recovery", badge: overdueCount },
    { id: "inventory", label: "Inventory & Trade Graph", badge: workspace.skus.length },
    { id: "invoices", label: "Invoices & Compliance", badge: workspace.invoices.length },
  ];

  const livePdfParty = pdfInvoice
    ? workspace.parties.find((p) => p.id === pdfInvoice.partyId)
    : undefined;
  const liveWaInvoice = whatsAppInvoice
    ? workspace.invoices.find((i) => i.id === whatsAppInvoice.id) || whatsAppInvoice
    : null;
  const liveWaParty = liveWaInvoice
    ? workspace.parties.find((p) => p.id === liveWaInvoice.partyId)
    : undefined;

  return (
    <div className="min-h-screen bg-[#0B0E14] text-gray-100">
      <TopBar
        activeBusiness={workspace.profile}
        businesses={businesses}
        kpis={kpis}
        language={language}
        onLanguageChange={setLanguage}
        onSwitchBusiness={async (id) => {
          await fetch("/api/businesses/switch", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ businessId: id }),
          });
          await loadState();
        }}
        onOpenBusinessModal={() => setBizModalOpen(true)}
        onResetDemo={async () => {
          await fetch("/api/reset", { method: "POST" });
          showToast("Demo workspace reset");
          await loadState();
        }}
      />

      {toast && (
        <div className="max-w-7xl mx-auto px-4 pt-4">
          <div className="rounded-xl bg-emerald-950/60 border border-emerald-800 px-4 py-2.5 text-xs font-medium text-emerald-200">
            {toast}
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        <VoiceCockpit
          workspace={workspace}
          language={language}
          externalCommand={cockpitCmd}
          onStateMutated={loadState}
          onToast={showToast}
          onOpenPdf={(inv) => setPdfInvoice(inv)}
          onOpenWhatsApp={(inv) => setWhatsAppInvoice(inv)}
        />

        <div className="space-y-4">
          <nav className="flex flex-wrap gap-1.5 border-b border-gray-800 pb-2">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-2 transition ${
                  tab === t.id
                    ? "bg-[#151B24] text-gray-50 border border-gray-700"
                    : "text-gray-400 hover:text-gray-200 hover:bg-[#111620]"
                }`}
              >
                <span>{t.label}</span>
                {t.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 text-[10px] rounded-full font-mono ${
                      tab === t.id
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-gray-800 text-gray-400"
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>

          {tab === "parties" && (
            <PartiesTab
              parties={workspace.parties}
              onMutated={loadState}
              onToast={showToast}
            />
          )}

          {tab === "inbox" && (
            <VoiceInboxTab
              workspace={workspace}
              onMutated={loadState}
              onToast={showToast}
              onReviewInCockpit={(draft, evaluation) =>
                setCockpitCmd({
                  id: Date.now(),
                  type: "HYDRATE_DRAFT",
                  draft,
                  evaluation,
                })
              }
            />
          )}

          {tab === "recovery" && (
            <UdhaarRecoveryTab
              workspace={workspace}
              language={language}
              onMutated={loadState}
              onToast={showToast}
            />
          )}

          {tab === "inventory" && (
            <InventoryTab
              workspace={workspace}
              onMutated={loadState}
              onToast={showToast}
              onRunVoiceTranscript={(text) =>
                setCockpitCmd({ id: Date.now(), type: "TRANSCRIPT", text })
              }
            />
          )}

          {tab === "invoices" && (
            <InvoicesComplianceTab
              workspace={workspace}
              onOpenPdf={(inv) => setPdfInvoice(inv)}
              onOpenWhatsApp={(inv) => setWhatsAppInvoice(inv)}
              onMutated={loadState}
              onToast={showToast}
            />
          )}
        </div>
      </main>

      <BusinessModal
        open={bizModalOpen}
        businesses={businesses}
        activeBusinessId={activeBusinessId}
        onClose={() => setBizModalOpen(false)}
        onCreatedOrUpdated={loadState}
      />

      <InvoicePdfModal
        invoice={pdfInvoice}
        seller={workspace.profile}
        party={livePdfParty}
        onClose={() => setPdfInvoice(null)}
      />

      <WhatsAppModal
        invoice={liveWaInvoice}
        seller={workspace.profile}
        party={liveWaParty}
        language={language}
        onClose={() => setWhatsAppInvoice(null)}
        onOpenPdf={(inv) => {
          setWhatsAppInvoice(null);
          setPdfInvoice(inv);
        }}
        onPaymentSettled={loadState}
        onToast={showToast}
      />
    </div>
  );
}
