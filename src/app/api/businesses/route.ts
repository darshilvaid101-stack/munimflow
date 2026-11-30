import { NextRequest, NextResponse } from "next/server";
import { store, createBusiness } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const root = store.getRoot();
  return NextResponse.json({
    activeBusinessId: root.activeBusinessId,
    businesses: Object.values(root.businesses).map((b) => b.profile),
  });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const template = (body.starterTemplate || "empty") as "empty" | "fmcg" | "hardware";
  const biz = createBusiness(template, body.name, {
    city: body.city,
    gstin: body.gstin,
    stateCode: body.stateCode,
    upiVpa: body.upiVpa,
    defaultMinMarginPct: body.defaultMinMarginPct,
  });

  if (body.name && template !== "empty") {
    biz.profile.name = body.name;
    biz.profile.id = `biz-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    biz.profile.isDemo = false;
  }

  const root = store.getRoot();
  root.businesses[biz.profile.id] = biz;
  root.activeBusinessId = biz.profile.id;
  store.setRoot(root);

  return NextResponse.json({ ok: true, business: biz.profile });
}
