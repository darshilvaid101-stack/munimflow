import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";
import { parseVoiceWithOptionalLLM } from "@/lib/nlp/llmParser";
import type { DraftInvoice } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const transcript = String(body.transcript || "").trim();
  const currentDraft = (body.currentDraft as DraftInvoice | null | undefined) || null;
  const selectedPartyId = body.selectedPartyId ? String(body.selectedPartyId) : undefined;

  if (!transcript) {
    return NextResponse.json({ error: "transcript is required" }, { status: 400 });
  }

  const biz = store.getActiveBusiness();
  const result = await parseVoiceWithOptionalLLM(transcript, biz, currentDraft, selectedPartyId);

  return NextResponse.json(result);
}
