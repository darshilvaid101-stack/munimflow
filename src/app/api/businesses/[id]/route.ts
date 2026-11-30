import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: { id: string } }
) {
  const root = store.getRoot();
  const biz = root.businesses[context.params.id];
  if (!biz) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  const body = await request.json();
  biz.profile = { ...biz.profile, ...body, id: biz.profile.id };
  root.businesses[context.params.id] = biz;
  store.setRoot(root);

  return NextResponse.json({ ok: true, business: biz.profile });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: { id: string } }
) {
  const root = store.getRoot();
  if (!root.businesses[context.params.id]) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  delete root.businesses[context.params.id];
  const remainingIds = Object.keys(root.businesses);

  if (remainingIds.length === 0) {
    root.activeBusinessId = "";
  } else if (root.activeBusinessId === context.params.id) {
    root.activeBusinessId = remainingIds[0];
  }

  store.setRoot(root);
  return NextResponse.json({ ok: true, activeBusinessId: root.activeBusinessId });
}
