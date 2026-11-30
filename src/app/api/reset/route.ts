import { NextResponse } from "next/server";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST() {
  store.resetStore();
  return NextResponse.json({ ok: true, message: "Store reset to seed data" });
}
