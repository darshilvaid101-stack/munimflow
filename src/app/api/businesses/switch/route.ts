import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const id = body.businessId || body.id;
  if (!id) {
    return NextResponse.json({ error: "businessId required" }, { status: 400 });
  }
  try {
    store.switchBusiness(id);
    return NextResponse.json({ ok: true, activeBusinessId: id });
  } catch {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }
}
