import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { parseVoiceLocally } from "@/lib/nlp/localParser";

export const dynamic = "force-dynamic";

export async function POST() {
  const biz = store.getActiveBusiness();
  const pending = biz.inboxOrders.filter((o) => o.status === "PENDING");

  const evaluated = pending.map((order) => {
    const parsed = parseVoiceLocally(`${order.partyName} ${order.transcript}`, biz);
    const hasWarnings =
      !parsed.draft ||
      parsed.status !== "OK" ||
      parsed.draft.stockWarnings.length > 0 ||
      parsed.draft.creditWarning !== null ||
      parsed.draft.marginWarnings.length > 0;

    return {
      orderId: order.id,
      partyName: order.partyName,
      transcript: order.transcript,
      classification: hasWarnings ? ("NEEDS_REVIEW" as const) : ("SAFE" as const),
      draft: parsed.draft || null,
    };
  });

  return NextResponse.json({ ok: true, orders: evaluated });
}
