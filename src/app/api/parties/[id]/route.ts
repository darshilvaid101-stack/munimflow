import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: { id: string } }
) {
  const biz = store.getActiveBusiness();
  const idx = biz.parties.findIndex((p) => p.id === context.params.id);
  if (idx === -1) {
    return NextResponse.json({ error: "Party not found" }, { status: 404 });
  }

  const body = await request.json();
  biz.parties[idx] = { ...biz.parties[idx], ...body, id: biz.parties[idx].id };
  store.updateActiveBusiness(biz);

  return NextResponse.json({ ok: true, party: biz.parties[idx] });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: { id: string } }
) {
  const biz = store.getActiveBusiness();
  const before = biz.parties.length;
  biz.parties = biz.parties.filter((p) => p.id !== context.params.id);
  if (biz.parties.length === before) {
    return NextResponse.json({ error: "Party not found" }, { status: 404 });
  }

  store.updateActiveBusiness(biz);
  return NextResponse.json({ ok: true });
}
