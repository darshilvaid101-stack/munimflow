import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";
import { commitAction } from "@/lib/actions";
import type { ConfirmAction } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const action = (await request.json()) as ConfirmAction;
  const biz = store.getActiveBusiness();

  try {
    const res = commitAction(biz, action);
    store.updateActiveBusiness(biz);
    return NextResponse.json(res);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to commit action";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
