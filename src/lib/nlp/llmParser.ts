import type { BusinessWorkspace, DraftInvoice, VoiceParseResult } from "../types";
import { evaluateDraftAction, getEffectiveSkuRate } from "../finance";
import { parseVoiceLocally } from "./localParser";
import { buildDraftResponse } from "./responder";

interface LlmExtractedOrder {
  intent?: string;
  partyId?: string;
  paymentMode?: "CREDIT" | "COD" | "UPI" | "CASH";
  discountPct?: number;
  inlinePaymentAmount?: number;
  lines?: Array<{ skuId: string; qty: number }>;
}

async function callGemini(prompt: string, apiKey: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
    }),
    signal: AbortSignal.timeout(4500),
  });
  if (!res.ok) throw new Error(`Gemini error ${res.status}`);
  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

async function callOpenAI(prompt: string, apiKey: string): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt }],
    }),
    signal: AbortSignal.timeout(4500),
  });
  if (!res.ok) throw new Error(`OpenAI error ${res.status}`);
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || "";
}

export async function parseVoiceWithOptionalLLM(
  rawInput: string,
  biz: BusinessWorkspace,
  currentDraft?: DraftInvoice | null,
  selectedPartyId?: string
): Promise<VoiceParseResult> {
  const localResult = parseVoiceLocally(rawInput, biz, currentDraft, selectedPartyId);

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  if (!geminiKey && !openaiKey) {
    return localResult;
  }

  if (
    localResult.status === "NEEDS_CLARIFICATION" ||
    localResult.intent === "TEACH_MEMORY" ||
    localResult.intent === "CREATE_ENTITY" ||
    localResult.intent === "CONFIRM_DRAFT" ||
    localResult.intent === "CANCEL_DRAFT"
  ) {
    return localResult;
  }

  try {
    const partyCatalog = biz.parties.map((p) => ({ id: p.id, name: p.name, city: p.city }));
    const skuCatalog = biz.skus.map((s) => ({ id: s.id, name: s.name, unit: s.unit }));

    const prompt = `Extract B2B wholesale order JSON from Hinglish/Hindi speech.
Parties: ${JSON.stringify(partyCatalog)}
SKUs: ${JSON.stringify(skuCatalog)}
Speech: ${JSON.stringify(rawInput)}
Return JSON: { "intent": "CREATE_INVOICE"|"CREDIT_NOTE"|"COMPOUND_ORDER", "partyId": string|null, "paymentMode": "CREDIT"|"COD"|"UPI"|"CASH", "discountPct": number, "inlinePaymentAmount": number|null, "lines": [{"skuId": string, "qty": number}] }`;

    const rawJson = geminiKey
      ? await callGemini(prompt, geminiKey)
      : await callOpenAI(prompt, openaiKey!);

    const parsed = JSON.parse(rawJson) as LlmExtractedOrder;
    if (!parsed.partyId || !parsed.lines || parsed.lines.length === 0) {
      return localResult;
    }

    const party = biz.parties.find((p) => p.id === parsed.partyId);
    if (!party) return localResult;

    const draftLines = parsed.lines
      .map((l) => {
        const sku = biz.skus.find((s) => s.id === l.skuId);
        if (!sku || l.qty <= 0) return null;
        return {
          skuId: sku.id,
          qty: l.qty,
          unitPrice: getEffectiveSkuRate(biz, party.id, sku),
          discountPct: parsed.discountPct || 0,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (draftLines.length === 0) return localResult;

    const isCreditNote = parsed.intent === "CREDIT_NOTE";
    const draftInput: DraftInvoice = {
      type: isCreditNote ? "CREDIT_NOTE" : "TAX_INVOICE",
      partyId: party.id,
      lines: draftLines,
      paymentMode: parsed.paymentMode || "CREDIT",
      rawTranscript: rawInput,
    };

    const evalRes = evaluateDraftAction(draftInput, biz);
    const inlinePayment =
      parsed.inlinePaymentAmount && parsed.inlinePaymentAmount > 0
        ? { amount: parsed.inlinePaymentAmount, mode: "UPI" as const }
        : localResult.inlinePayment;

    const intent = isCreditNote
      ? "CREDIT_NOTE"
      : inlinePayment
        ? "COMPOUND_ORDER"
        : "CREATE_INVOICE";

    return {
      ...localResult,
      status: "OK",
      intent,
      engineMode: "llm",
      partyId: party.id,
      partyName: party.name,
      paymentMode: draftInput.paymentMode,
      inlinePayment,
      draft: evalRes,
      responseText: buildDraftResponse(evalRes, intent, inlinePayment),
    };
  } catch {
    return localResult;
  }
}
