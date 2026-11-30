import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: { id: string } }
) {
  const biz = store.getActiveBusiness();
  const idx = biz.skus.findIndex((s) => s.id === context.params.id);
  if (idx === -1) {
    return NextResponse.json({ error: "SKU not found" }, { status: 404 });
  }

  const body = await request.json();
  biz.skus[idx] = { ...biz.skus[idx], ...body, id: biz.skus[idx].id };
  store.updateActiveBusiness(biz);

  return NextResponse.json({ ok: true, sku: biz.skus[idx] });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: { id: string } }
) {
  const biz = store.getActiveBusiness();
  const before = biz.skus.length;
  biz.skus = biz.skus.filter((s) => s.id !== context.params.id);
  if (biz.skus.length === before) {
    return NextResponse.json({ error: "SKU not found" }, { status: 404 });
  }

  store.updateActiveBusiness(biz);
  return NextResponse.json({ ok: true });
}
