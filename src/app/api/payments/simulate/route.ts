import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";
import { commitAction } from "@/lib/actions";
import type { PaymentMode } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const partyId = String(body.partyId || "");
  const invoiceId = body.invoiceId ? String(body.invoiceId) : undefined;
  const amount = Number(body.amount || 0);
  const mode = (body.mode || "UPI") as PaymentMode;

  if (!partyId || amount <= 0) {
    return NextResponse.json(
      { error: "partyId and positive amount required" },
      { status: 400 }
    );
  }

  const biz = store.getActiveBusiness();
  try {
    const res = commitAction(biz, {
      type: "COMMIT_PAYMENT",
      payment: { partyId, amount, mode, invoiceId },
    });
    store.updateActiveBusiness(biz);
    const updatedParty = biz.parties.find((p) => p.id === partyId);
    return NextResponse.json({
      ok: true,
      summary: res.summary,
      party: updatedParty,
      invoice: res.invoice,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Payment simulation failed";
    return NextResponse.json({ error: message }, { status: 404 });
  }
}
