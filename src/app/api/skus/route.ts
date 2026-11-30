import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";
import type { SKU } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const body = await request.json();
  if (!body.name) {
    return NextResponse.json({ error: "SKU name required" }, { status: 400 });
  }

  const biz = store.getActiveBusiness();
  const name: string = body.name;
  const vernacularAliases: string[] = Array.isArray(body.vernacularAliases)
    ? body.vernacularAliases
    : [name.toLowerCase(), name.toLowerCase().split(/\s+/)[0]].filter(Boolean);

  const defaultRate = Number(body.defaultRate || 100);
  const sku: SKU = {
    id: `sku-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    vernacularAliases: [...new Set(vernacularAliases)],
    hsn: body.hsn || "0000",
    unit: (body.unit || "peti").toLowerCase(),
    costPrice: Number(body.costPrice ?? Math.round(defaultRate * 0.88)),
    defaultRate,
    minMarginPct: Number(body.minMarginPct ?? biz.profile.defaultMinMarginPct),
    gstPct: Number(body.gstPct ?? 12),
    stock: Number(body.stock ?? 20),
    reorderLevel: Number(body.reorderLevel ?? 5),
  };

  biz.skus.push(sku);
  store.updateActiveBusiness(biz);

  return NextResponse.json({ ok: true, sku });
}
