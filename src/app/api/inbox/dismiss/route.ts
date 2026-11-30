import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const orderId = String(body.orderId || "");
  if (!orderId) {
    return NextResponse.json({ error: "orderId required" }, { status: 400 });
  }

  const biz = store.getActiveBusiness();
  const order = biz.inboxOrders.find((o) => o.id === orderId);
  if (!order) {
    return NextResponse.json({ error: "Inbox order not found" }, { status: 404 });
  }

  order.status = "REJECTED";
  store.updateActiveBusiness(biz);

  return NextResponse.json({ ok: true, orderId });
}
