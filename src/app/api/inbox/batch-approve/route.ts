import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { parseVoiceLocally } from "@/lib/nlp/localParser";
import { commitAction } from "@/lib/actions";

export const dynamic = "force-dynamic";

export async function POST() {
  const biz = store.getActiveBusiness();
  const pending = biz.inboxOrders.filter((o) => o.status === "PENDING");

  const safeIds: string[] = [];
  for (const order of pending) {
    const parsed = parseVoiceLocally(`${order.partyName} ${order.transcript}`, biz);
    if (
      parsed.status === "OK" &&
      parsed.draft &&
      parsed.draft.stockWarnings.length === 0 &&
      !parsed.draft.creditWarning &&
      parsed.draft.marginWarnings.length === 0
    ) {
      safeIds.push(order.id);
    }
  }

  const res = commitAction(biz, {
    type: "COMMIT_BATCH_APPROVE",
    batchOrderIds: safeIds,
  });
  store.updateActiveBusiness(biz);

  return NextResponse.json({ ok: true, approvedIds: safeIds, summary: res.summary });
}
