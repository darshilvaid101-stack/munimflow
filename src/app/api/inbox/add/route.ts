import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const biz = store.getActiveBusiness();
  const party = biz.parties.find((p) => p.id === body.partyId);
  if (!party) {
    return NextResponse.json({ error: "Party not found" }, { status: 404 });
  }
  if (!body.transcript) {
    return NextResponse.json({ error: "transcript is required" }, { status: 400 });
  }

  const order = {
    id: `inbox-${Date.now()}`,
    partyId: party.id,
    partyName: party.name,
    transcript: String(body.transcript),
    status: "PENDING" as const,
    receivedAt: new Date().toISOString(),
  };

  biz.inboxOrders.unshift(order);
  store.updateActiveBusiness(biz);

  return NextResponse.json({ ok: true, order });
}
