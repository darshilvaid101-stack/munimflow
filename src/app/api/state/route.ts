import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { r2 } from "@/lib/finance";
import type { KPIs } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const root = store.getRoot();
  const biz = store.getActiveBusiness();
  const businesses = Object.values(root.businesses).map((b) => b.profile);

  if (!biz) {
    return NextResponse.json({
      activeBusinessId: "",
      businesses,
      state: null,
      kpis: null,
    });
  }

  const todayStr = new Date().toISOString().slice(0, 10);

  const todayInvoices = biz.invoices.filter(
    (i) => i.date === todayStr && i.type === "TAX_INVOICE"
  );

  const kpis: KPIs = {
    todaySales: r2(todayInvoices.reduce((s, i) => s + i.grandTotal, 0)),
    pendingUdhaar: r2(biz.parties.reduce((s, p) => s + p.balance, 0)),
    todayGrossProfit: r2(todayInvoices.reduce((s, i) => s + i.grossProfit, 0)),
    minutesReclaimed: biz.minutesReclaimed,
    llmKeyConfigured: !!(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY),
    totalParties: biz.parties.length,
    totalSkus: biz.skus.length,
    lowStockCount: biz.skus.filter((s) => s.stock <= s.reorderLevel).length,
    pendingInbox: biz.inboxOrders.filter((o) => o.status === "PENDING").length,
  };

  return NextResponse.json({
    activeBusinessId: root.activeBusinessId,
    businesses,
    state: biz,
    kpis,
  });
}
