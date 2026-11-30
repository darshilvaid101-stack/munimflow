import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";
import type { Party } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const body = await request.json();
  if (!body.name) {
    return NextResponse.json({ error: "Party name required" }, { status: 400 });
  }

  const biz = store.getActiveBusiness();
  const name: string = body.name;
  const aliases: string[] = Array.isArray(body.aliases)
    ? body.aliases
    : [name.toLowerCase(), name.toLowerCase().split(/\s+/)[0]].filter(Boolean);

  const party: Party = {
    id: `party-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    aliases: [...new Set(aliases)],
    gstin: body.gstin || "",
    stateCode: body.stateCode || biz.profile.stateCode || "23",
    city: body.city || "",
    phone: body.phone || "",
    balance: Number(body.balance || 0),
    creditLimit: Number(body.creditLimit || 50000),
    paymentTermsDays: Number(body.paymentTermsDays || 15),
    oldestOverdueDays: Number(body.oldestOverdueDays || 0),
    verifiedTradeScore: Number(body.verifiedTradeScore ?? 75),
    digitalBillsCount: Number(body.digitalBillsCount || 0),
    onTimeStreak: Number(body.onTimeStreak || 0),
  };

  biz.parties.push(party);
  store.updateActiveBusiness(biz);

  return NextResponse.json({ ok: true, party });
}
