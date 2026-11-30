import type {
  BusinessWorkspace,
  DraftInvoice,
  PaymentMode,
  ParsedOrderLine,
  VoiceParseResult,
} from "../types";
import { evaluateDraftAction, getEffectiveSkuRate, r2 } from "../finance";
import { normalizeTranscript } from "./normalizer";
import { matchParty, matchSKU } from "./fuzzy";
import { buildDraftResponse, buildStaticResponse } from "./responder";

function extractPaymentMode(norm: string): PaymentMode | undefined {
  if (/\b(cod|cash on delivery|delivery pe cash)\b/i.test(norm)) return "COD";
  if (/\b(upi|gpay|phonepe|paytm|online paid|paid)\b/i.test(norm)) return "UPI";
  if (/\b(cash|nakad)\b/i.test(norm)) return "CASH";
  if (/\b(credit|udhaar|udhar|baaki|khata)\b/i.test(norm)) return "CREDIT";
  return undefined;
}

function extractInlinePayment(norm: string): { amount: number; mode: PaymentMode } | undefined {
  const m =
    norm.match(/\b(\d+(?:\.\d+)?)\s*(?:rs|rupees|inr)?\s*(?:upi|cash|neft|rtgs)?\s*(?:jama|bheja|mila|received|diya|aaya|paid)\b/i) ||
    norm.match(/\b(?:jama|received|paid)\s*(?:rs|rupees|inr)?\s*(\d+(?:\.\d+)?)\b/i);
  if (!m) return undefined;
  const amount = parseFloat(m[1]);
  if (!Number.isFinite(amount) || amount <= 0) return undefined;
  const mode: PaymentMode = /\bcash\b/i.test(norm) ? "CASH" : "UPI";
  return { amount, mode };
}

function extractDiscountPct(norm: string): number {
  const m = norm.match(/\b(\d+(?:\.\d+)?)\s*(?:%|percent|pct)\s*(?:discount|off|chhoot|kam)?\b/i);
  if (!m) return 0;
  const val = parseFloat(m[1]);
  return Number.isFinite(val) && val >= 0 && val <= 90 ? val : 0;
}

function extractOrderLines(
  norm: string,
  biz: BusinessWorkspace,
  partyId?: string
): ParsedOrderLine[] {
  const cleaned = norm
    .replace(/\b\d+(?:\.\d+)?\s*(?:%|percent|pct)\s*(?:discount|off|chhoot|kam)?\b/gi, " ")
    .replace(/\b\d+(?:\.\d+)?\s*(?:rs|rupees|inr)?\s*(?:upi|cash|neft|rtgs)?\s*(?:jama|bheja|mila|received|diya|aaya|paid)\b/gi, " ")
    .replace(/\b\d+\s*(?:din|days)\b/gi, " ");

  const segments = cleaned.split(/\b(?:aur|and|,|plus)\b/i).map((s) => s.trim()).filter(Boolean);
  const lines: ParsedOrderLine[] = [];

  for (const seg of segments) {
    const qtyUnitMatches = Array.from(
      seg.matchAll(/\b(\d+(?:\.\d+)?)\s*(?:(peti|dabba|bora|bundle|pcs)\s+)?([a-z0-9-]+(?:\s+[a-z0-9-]+){0,3})/gi)
    );
    if (qtyUnitMatches.length === 0) continue;

    for (const match of qtyUnitMatches) {
      const qty = parseFloat(match[1]);
      if (!Number.isFinite(qty) || qty <= 0) continue;
      const phrase = match[3].trim();
      if (/^(percent|rs|rupees|din|days|upi|cash)$/i.test(phrase)) continue;

      const { sku } = matchSKU(phrase, biz.skus);
      if (!sku) continue;

      const unitPrice = partyId ? getEffectiveSkuRate(biz, partyId, sku) : sku.defaultRate;
      const existing = lines.find((l) => l.skuId === sku.id);
      if (existing) {
        existing.qty += qty;
      } else {
        lines.push({
          skuId: sku.id,
          skuName: sku.name,
          qty,
          unit: sku.unit,
          unitPrice,
          discountPct: 0,
        });
      }
    }
  }

  return lines;
}

function parseTeachMemory(
  raw: string,
  norm: string,
  biz: BusinessWorkspace
): VoiceParseResult | null {
  const rateMatch = norm.match(
    /^([a-z\s]+?)\s+(?:ka|ki|ke|for)\s+([a-z0-9\s-]+?)\s+rate\s+(\d+(?:\.\d+)?)\s*(?:fix|set|kar\s*do|rakh\s*do)?/i
  );
  if (rateMatch) {
    const partyQ = rateMatch[1].trim();
    const skuQ = rateMatch[2].trim();
    const rate = parseFloat(rateMatch[3]);
    const pRes = matchParty(partyQ, biz.parties);
    const sRes = matchSKU(skuQ, biz.skus);
    if (pRes.party && sRes.sku && Number.isFinite(rate) && rate > 0) {
      return {
        status: "OK",
        intent: "TEACH_MEMORY",
        engineMode: "local",
        partyId: pRes.party.id,
        partyName: pRes.party.name,
        teachMemory: {
          kind: "RATE",
          phrase: `${pRes.party.name} - ${sRes.sku.name}`,
          targetName: sRes.sku.name,
          value: rate,
        },
        selfCorrections: [],
        responseText: buildStaticResponse(
          `${pRes.party.name} ke liye ${sRes.sku.name} ka rate ₹${rate} set karne ke liye confirm karein.`,
          `${pRes.party.name} के लिए ${sRes.sku.name} का रेट ₹${rate} सेट करने की पुष्टि करें।`,
          `Confirm setting ${sRes.sku.name} rate to ₹${rate} for ${pRes.party.name}.`
        ),
        normalizedInput: norm,
        rawInput: raw,
      };
    }
  }

  const aliasMatch =
    norm.match(/^(?:remember\s+)?(.+?)\s+(?:matlab|means|bole\s+to|yani|is)\s+(.+?)(?:\s+hai)?$/i);
  if (aliasMatch) {
    const phrase = aliasMatch[1].trim();
    const targetQ = aliasMatch[2].trim();
    const sRes = matchSKU(targetQ, biz.skus);
    if (sRes.sku) {
      return {
        status: "OK",
        intent: "TEACH_MEMORY",
        engineMode: "local",
        teachMemory: {
          kind: "ALIAS",
          phrase,
          targetName: sRes.sku.name,
          value: sRes.sku.id,
        },
        selfCorrections: [],
        responseText: buildStaticResponse(
          `Yaad rakhunga: "${phrase}" matlab ${sRes.sku.name}. Confirm karein?`,
          `याद रखूँगा: "${phrase}" मतलब ${sRes.sku.name}। कन्फर्म करें?`,
          `Got it: "${phrase}" maps to ${sRes.sku.name}. Confirm?`
        ),
        normalizedInput: norm,
        rawInput: raw,
      };
    }
    const pRes = matchParty(targetQ, biz.parties);
    if (pRes.party) {
      return {
        status: "OK",
        intent: "TEACH_MEMORY",
        engineMode: "local",
        partyId: pRes.party.id,
        partyName: pRes.party.name,
        teachMemory: {
          kind: "ALIAS",
          phrase,
          targetName: pRes.party.name,
          value: pRes.party.id,
        },
        selfCorrections: [],
        responseText: buildStaticResponse(
          `Yaad rakhunga: "${phrase}" matlab ${pRes.party.name}. Confirm karein?`,
          `याद रखूँगा: "${phrase}" मतलब ${pRes.party.name}। कन्फर्म करें?`,
          `Got it: "${phrase}" maps to ${pRes.party.name}. Confirm?`
        ),
        normalizedInput: norm,
        rawInput: raw,
      };
    }
  }

  return null;
}

function parseCreateEntity(
  raw: string,
  norm: string
): VoiceParseResult | null {
  if (/\b(?:naya|new)\s+(?:party|customer|buyer)\b/i.test(norm)) {
    const afterColon = raw.includes(":") ? raw.split(":").slice(1).join(":") : raw.replace(/^.*?\b(?:add\s+karo|create|banao)\b[:\s-]*/i, "");
    const parts = afterColon.split(",").map((s) => s.trim()).filter(Boolean);
    const name = (parts[0] || "New Party").replace(/\bcredit\s*limit.*$/i, "").trim();
    const city = parts[1] && !/\d{4,}/.test(parts[1]) ? parts[1] : "Indore";
    const limitMatch = norm.match(/\bcredit\s*limit\s*(\d+)/i);
    const creditLimit = limitMatch ? parseInt(limitMatch[1], 10) : 50000;

    return {
      status: "OK",
      intent: "CREATE_ENTITY",
      engineMode: "local",
      createEntity: {
        entityType: "PARTY",
        data: { name, city, creditLimit, stateCode: "23", paymentTermsDays: 15 },
      },
      selfCorrections: [],
      responseText: buildStaticResponse(
        `Nayi party "${name}" (${city}, limit ₹${creditLimit.toLocaleString("en-IN")}) add karne ke liye confirm karein.`,
        `नई पार्टी "${name}" जोड़ने के लिए कन्फर्म करें।`,
        `Confirm adding new party "${name}" (${city}, limit ₹${creditLimit.toLocaleString("en-IN")}).`
      ),
      normalizedInput: norm,
      rawInput: raw,
    };
  }

  if (/\b(?:naya|new)\s+(?:product|sku|item)\b/i.test(norm)) {
    const afterColon = raw.includes(":") ? raw.split(":").slice(1).join(":") : raw.replace(/^.*?\b(?:add\s+karo|create|banao)\b[:\s-]*/i, "");
    const firstChunk = afterColon.split(",")[0].trim();
    const name = firstChunk.replace(/\b(?:rate|cost|stock|gst)\b.*$/i, "").trim() || "New Product";
    const rateMatch = norm.match(/\brate\s*(\d+(?:\.\d+)?)/i);
    const costMatch = norm.match(/\bcost\s*(\d+(?:\.\d+)?)/i);
    const stockMatch = norm.match(/\bstock\s*(\d+(?:\.\d+)?)/i);
    const gstMatch = norm.match(/\bgst\s*(\d+(?:\.\d+)?)/i);
    const defaultRate = rateMatch ? parseFloat(rateMatch[1]) : 100;
    const costPrice = costMatch ? parseFloat(costMatch[1]) : r2(defaultRate * 0.88);
    const stock = stockMatch ? parseInt(stockMatch[1], 10) : 20;
    const gstPct = gstMatch ? parseFloat(gstMatch[1]) : 12;
    const unitMatch = norm.match(/\b(peti|dabba|bora|bundle|pcs)\b/i);
    const unit = unitMatch ? unitMatch[1].toLowerCase() : "peti";

    return {
      status: "OK",
      intent: "CREATE_ENTITY",
      engineMode: "local",
      createEntity: {
        entityType: "SKU",
        data: { name, unit, defaultRate, costPrice, stock, gstPct, minMarginPct: 5 },
      },
      selfCorrections: [],
      responseText: buildStaticResponse(
        `Naya product "${name}" (rate ₹${defaultRate}, stock ${stock} ${unit}) add karne ke liye confirm karein.`,
        `नया प्रोडक्ट "${name}" जोड़ने के लिए कन्फर्म करें।`,
        `Confirm adding new SKU "${name}" (rate ₹${defaultRate}, stock ${stock} ${unit}).`
      ),
      normalizedInput: norm,
      rawInput: raw,
    };
  }

  return null;
}

function parseBIQuery(raw: string, norm: string, biz: BusinessWorkspace): VoiceParseResult | null {
  if (!/\b(kitna|kitne|kaun|highest|sabse|total|sales|profit|margin|udhaar|udhar|overdue|low\s*stock|stock\s*khatam|score|balance|batao|show|what\s+is)\b/i.test(norm)) {
    return null;
  }
  if (/\b(\d+\s*(?:peti|dabba|bora|bundle|pcs)|bill\s+kar|bhej\s+do|return|wapas|reminder)\b/i.test(norm)) {
    return null;
  }

  const today = new Date().toISOString().slice(0, 10);
  const todayInvs = biz.invoices.filter((i) => i.date === today && i.type === "TAX_INVOICE");
  const todaySales = r2(todayInvs.reduce((s, i) => s + i.grandTotal, 0));
  const todayProfit = r2(todayInvs.reduce((s, i) => s + i.grossProfit, 0));

  const pRes = matchParty(norm, biz.parties);
  if (pRes.party) {
    const p = pRes.party;
    const ans = `${p.name} ka pending balance ₹${p.balance.toLocaleString("en-IN")} hai (limit ₹${p.creditLimit.toLocaleString("en-IN")}), Verified Trade Score ${p.verifiedTradeScore}/100.`;
    return {
      status: "OK",
      intent: "BI_QUERY",
      engineMode: "local",
      partyId: p.id,
      partyName: p.name,
      biAnswer: ans,
      selfCorrections: [],
      responseText: buildStaticResponse(
        ans,
        `${p.name} का बकाया ₹${p.balance.toLocaleString("en-IN")} है और ट्रेड स्कोर ${p.verifiedTradeScore}/100 है।`,
        `${p.name} has balance ₹${p.balance.toLocaleString("en-IN")} (limit ₹${p.creditLimit.toLocaleString("en-IN")}), Verified Trade Score ${p.verifiedTradeScore}/100.`
      ),
      normalizedInput: norm,
      rawInput: raw,
    };
  }

  if (/\b(low\s*stock|stock\s*khatam|kam\s*stock)\b/i.test(norm)) {
    const low = biz.skus.filter((s) => s.stock <= s.reorderLevel);
    const ans =
      low.length > 0
        ? `Low stock items: ${low.map((s) => `${s.name} (${s.stock} ${s.unit})`).join(", ")}.`
        : "Sabhi items ka stock healthy hai.";
    return {
      status: "OK",
      intent: "BI_QUERY",
      engineMode: "local",
      biAnswer: ans,
      selfCorrections: [],
      responseText: buildStaticResponse(ans, ans, ans),
      normalizedInput: norm,
      rawInput: raw,
    };
  }

  if (/\b(udhaar|udhar|highest|sabse|overdue)\b/i.test(norm)) {
    const sorted = [...biz.parties].sort((a, b) => b.balance - a.balance);
    const top = sorted[0];
    const totalUdhaar = biz.parties.reduce((s, p) => s + p.balance, 0);
    const ans = top
      ? `Total pending udhaar ₹${totalUdhaar.toLocaleString("en-IN")} hai. Sabse zyada ${top.name} par ₹${top.balance.toLocaleString("en-IN")} (${top.oldestOverdueDays}d overdue).`
      : "Koi pending udhaar nahi hai.";
    return {
      status: "OK",
      intent: "BI_QUERY",
      engineMode: "local",
      biAnswer: ans,
      selfCorrections: [],
      responseText: buildStaticResponse(
        ans,
        ans,
        top
          ? `Total pending credit is ₹${totalUdhaar.toLocaleString("en-IN")}. Highest is ${top.name} at ₹${top.balance.toLocaleString("en-IN")}.`
          : "No pending credit."
      ),
      normalizedInput: norm,
      rawInput: raw,
    };
  }

  const ans = `Aaj ki total sales ₹${todaySales.toLocaleString("en-IN")} aur gross profit ₹${todayProfit.toLocaleString("en-IN")} hai (${todayInvs.length} bills).`;
  return {
    status: "OK",
    intent: "BI_QUERY",
    engineMode: "local",
    biAnswer: ans,
    selfCorrections: [],
    responseText: buildStaticResponse(
      ans,
      `आज की कुल बिक्री ₹${todaySales.toLocaleString("en-IN")} और मुनाफा ₹${todayProfit.toLocaleString("en-IN")} है।`,
      `Today's sales: ₹${todaySales.toLocaleString("en-IN")}, gross profit: ₹${todayProfit.toLocaleString("en-IN")}.`
    ),
    normalizedInput: norm,
    rawInput: raw,
  };
}

export function parseVoiceLocally(
  rawInput: string,
  biz: BusinessWorkspace,
  currentDraft?: DraftInvoice | null,
  selectedPartyId?: string
): VoiceParseResult {
  const { normalized: norm, selfCorrections } = normalizeTranscript(rawInput);

  if (!norm || norm.length < 2) {
    return {
      status: "LOW_CONFIDENCE",
      intent: "CREATE_INVOICE",
      engineMode: "local",
      selfCorrections,
      clarificationMessage: "Awaaz clear nahi aayi. Kripya party aur item dobara bolein.",
      responseText: buildStaticResponse(
        "Awaaz clear nahi aayi, kripya party aur item dobara bolein.",
        "आवाज़ साफ़ नहीं आई, कृपया फिर से बोलें।",
        "Could not catch that clearly. Please repeat the party and items."
      ),
      normalizedInput: norm,
      rawInput,
    };
  }

  if (currentDraft && /^(haan|han|yes|confirm|pakka|bhej\s*do|approve|ok|done)$/i.test(norm)) {
    const evalRes = evaluateDraftAction(currentDraft, biz);
    return {
      status: "OK",
      intent: "CONFIRM_DRAFT",
      engineMode: "local",
      partyId: currentDraft.partyId,
      partyName: evalRes.invoice.partyName,
      paymentMode: currentDraft.paymentMode,
      draft: evalRes,
      selfCorrections,
      responseText: buildStaticResponse(
        `Confirming ${evalRes.invoice.partyName} ka bill.`,
        `बिल कन्फर्म किया जा रहा है।`,
        `Confirming invoice for ${evalRes.invoice.partyName}.`
      ),
      normalizedInput: norm,
      rawInput,
    };
  }

  if (currentDraft && /^(cancel|ruko|mat\s*bhejo|rehne\s*do|discard)$/i.test(norm)) {
    return {
      status: "OK",
      intent: "CANCEL_DRAFT",
      engineMode: "local",
      selfCorrections,
      responseText: buildStaticResponse(
        "Draft cancel kar diya gaya hai.",
        "ड्राफ्ट रद्द कर दिया गया है।",
        "Draft cancelled."
      ),
      normalizedInput: norm,
      rawInput,
    };
  }

  if (/\b(approve\s+all\s+safe|sab\s+safe\s+orders?\s+approve|safe\s+inbox)\b/i.test(norm)) {
    const pending = biz.inboxOrders.filter((o) => o.status === "PENDING");
    const safeIds: string[] = [];
    for (const o of pending) {
      const sub = parseVoiceLocally(`${o.partyName} ${o.transcript}`, biz);
      if (
        sub.status === "OK" &&
        sub.draft &&
        sub.draft.stockWarnings.length === 0 &&
        !sub.draft.creditWarning &&
        sub.draft.marginWarnings.length === 0
      ) {
        safeIds.push(o.id);
      }
    }
    return {
      status: "OK",
      intent: "BATCH_INBOX_APPROVE",
      engineMode: "local",
      batchApproveIds: safeIds,
      selfCorrections,
      responseText: buildStaticResponse(
        `${safeIds.length} safe inbox orders approve karne ke liye ready hain.`,
        `${safeIds.length} सुरक्षित ऑर्डर मंज़ूर करने के लिए तैयार हैं।`,
        `${safeIds.length} safe inbox orders ready to approve.`
      ),
      normalizedInput: norm,
      rawInput,
    };
  }

  if (/\b(reminder|yaad\s*dila|recover|vasooli)\b/i.test(norm)) {
    const daysMatch = norm.match(/\b(\d+)\s*(?:din|days)\b/i);
    const minOverdueDays = daysMatch ? parseInt(daysMatch[1], 10) : 15;
    const tone: "Polite" | "Firm" | "Urgent" = /\b(urgent|sakht|strict)\b/i.test(norm)
      ? "Urgent"
      : /\b(firm|kadak)\b/i.test(norm)
        ? "Firm"
        : "Polite";
    const targets = biz.parties
      .filter((p) => p.balance > 0 && p.oldestOverdueDays >= minOverdueDays)
      .map((p) => ({
        partyId: p.id,
        partyName: p.name,
        balance: p.balance,
        overdueDays: p.oldestOverdueDays,
      }));
    return {
      status: "OK",
      intent: "UDHAAR_RECOVERY",
      engineMode: "local",
      recoveryFilter: { minOverdueDays, tone, targets },
      selfCorrections,
      responseText: buildStaticResponse(
        `${targets.length} parties (${minOverdueDays}+ din overdue) ko ${tone} WhatsApp reminder bhejne ke liye confirm karein.`,
        `${targets.length} पार्टियों को रिमाइंडर भेजने की पुष्टि करें।`,
        `Confirm sending ${tone} WhatsApp reminders to ${targets.length} parties overdue ${minOverdueDays}+ days.`
      ),
      normalizedInput: norm,
      rawInput,
    };
  }

  const teachRes = parseTeachMemory(rawInput, norm, biz);
  if (teachRes) return teachRes;

  const createRes = parseCreateEntity(rawInput, norm);
  if (createRes) return createRes;

  if (currentDraft) {
    const payMode = extractPaymentMode(norm);
    const discountPct = extractDiscountPct(norm);
    const updatedLines = currentDraft.lines.map((l) => ({ ...l }));
    let touched = false;

    if (/max\s+safe\s+discount|safe\s+discount/i.test(norm)) {
      for (const l of updatedLines) {
        const sku = biz.skus.find((s) => s.id === l.skuId);
        if (!sku) continue;
        const minAllowed = sku.costPrice * (1 + sku.minMarginPct / 100);
        const safePct = l.unitPrice > 0 ? Math.max(0, r2(((l.unitPrice - minAllowed) / l.unitPrice) * 100)) : 0;
        l.discountPct = safePct;
      }
      touched = true;
    } else if (discountPct > 0) {
      for (const l of updatedLines) l.discountPct = discountPct;
      touched = true;
    }

    const qtyEdits = Array.from(norm.matchAll(/\b([a-z0-9-]+(?:\s+[a-z0-9-]+){0,2}?)\s+(?:ko\s+)?(\d+)\s*(?:peti|dabba|bora|bundle|pcs)?\s*(?:kar\s*do|kardo|rakh\s*do|make\s+it)?/gi));
    for (const m of qtyEdits) {
      const { sku } = matchSKU(m[1], biz.skus);
      const q = parseInt(m[2], 10);
      if (sku && Number.isFinite(q) && q > 0) {
        const line = updatedLines.find((l) => l.skuId === sku.id);
        if (line) {
          line.qty = q;
          touched = true;
        }
      }
    }

    const pRes = matchParty(norm, biz.parties);
    const newPartyId = pRes.party ? pRes.party.id : currentDraft.partyId;
    if (pRes.party) touched = true;
    if (payMode) touched = true;

    if (touched) {
      const nextDraft: DraftInvoice = {
        ...currentDraft,
        partyId: newPartyId,
        lines: updatedLines,
        paymentMode: payMode || currentDraft.paymentMode,
      };
      const evalRes = evaluateDraftAction(nextDraft, biz);
      return {
        status: "OK",
        intent: "REFINE_DRAFT",
        engineMode: "local",
        partyId: nextDraft.partyId,
        partyName: evalRes.invoice.partyName,
        paymentMode: nextDraft.paymentMode,
        draft: evalRes,
        selfCorrections,
        responseText: buildDraftResponse(evalRes, "REFINE_DRAFT"),
        normalizedInput: norm,
        rawInput,
      };
    }
  }

  const biRes = parseBIQuery(rawInput, norm, biz);
  if (biRes) return biRes;

  const isCreditNote = /\b(wapas|return|damaged|kharab|credit\s*note|toota)\b/i.test(norm);
  const inlinePayment = extractInlinePayment(norm);
  const normWithoutInlinePay = norm.replace(
    /\b\d+(?:\.\d+)?\s*(?:rs|rupees|inr)?\s*(?:upi|cash|neft|rtgs)?\s*(?:jama|bheja|mila|received|diya|aaya|paid)\b/gi,
    " "
  );
  const paymentMode = extractPaymentMode(normWithoutInlinePay) || "CREDIT";
  const discountPct = extractDiscountPct(norm);

  const explicitParty = selectedPartyId
    ? biz.parties.find((p) => p.id === selectedPartyId) || null
    : null;
  const partyMatch = explicitParty
    ? { party: explicitParty, ambiguous: false, options: [] }
    : matchParty(norm, biz.parties);
  if (partyMatch.ambiguous) {
    return {
      status: "NEEDS_CLARIFICATION",
      intent: isCreditNote ? "CREDIT_NOTE" : "CREATE_INVOICE",
      engineMode: "local",
      selfCorrections,
      disambiguationOptions: partyMatch.options,
      clarificationMessage: `Multiple parties match: ${partyMatch.options.map((o) => o.name).join(" ya ")}?`,
      responseText: buildStaticResponse(
        `Kaunse party ka bill banana hai: ${partyMatch.options.map((o) => o.name).join(" ya ")}?`,
        `किस पार्टी का बिल बनाना है: ${partyMatch.options.map((o) => o.name).join(" या ")}?`,
        `Which party did you mean: ${partyMatch.options.map((o) => o.name).join(" or ")}?`
      ),
      normalizedInput: norm,
      rawInput,
    };
  }

  const orderLines = extractOrderLines(norm, biz, partyMatch.party?.id);

  if (!partyMatch.party && orderLines.length === 0) {
    return {
      status: "LOW_CONFIDENCE",
      intent: "CREATE_INVOICE",
      engineMode: "local",
      selfCorrections,
      clarificationMessage: "Party aur item samajh nahi aaya. Kripya saaf bolein.",
      responseText: buildStaticResponse(
        "Party aur item samajh nahi aaya. Kripya dobara bolein.",
        "पार्टी और सामान समझ नहीं आया। कृपया फिर बोलें।",
        "Could not identify party or items. Please try again."
      ),
      normalizedInput: norm,
      rawInput,
    };
  }

  if (!partyMatch.party && orderLines.length > 0) {
    return {
      status: "NEEDS_CLARIFICATION",
      intent: isCreditNote ? "CREDIT_NOTE" : "CREATE_INVOICE",
      engineMode: "local",
      lines: orderLines,
      selfCorrections,
      disambiguationOptions: biz.parties.slice(0, 4).map((p) => ({
        id: p.id,
        name: p.name,
        detail: `${p.city} · Bal ₹${p.balance.toLocaleString("en-IN")}`,
        score: 0.5,
      })),
      clarificationMessage: "Party ka naam clear nahi hua. Kaunsi party select karein?",
      responseText: buildStaticResponse(
        "Items mil gaye, par party ka naam clear nahi hua. Kaunsi party hai?",
        "सामान मिल गया, पर पार्टी का नाम स्पष्ट नहीं हुआ।",
        "Got the items, which party is this order for?"
      ),
      normalizedInput: norm,
      rawInput,
    };
  }

  const party = partyMatch.party!;

  if (orderLines.length === 0 && inlinePayment) {
    return {
      status: "OK",
      intent: "COMPOUND_ORDER",
      engineMode: "local",
      partyId: party.id,
      partyName: party.name,
      inlinePayment,
      selfCorrections,
      responseText: buildStaticResponse(
        `${party.name} ke ₹${inlinePayment.amount.toLocaleString("en-IN")} (${inlinePayment.mode}) jama karne ke liye confirm karein.`,
        `${party.name} के ₹${inlinePayment.amount.toLocaleString("en-IN")} जमा करने की पुष्टि करें।`,
        `Confirm recording ₹${inlinePayment.amount.toLocaleString("en-IN")} ${inlinePayment.mode} payment from ${party.name}.`
      ),
      normalizedInput: norm,
      rawInput,
    };
  }

  if (orderLines.length === 0) {
    return {
      status: "LOW_CONFIDENCE",
      intent: isCreditNote ? "CREDIT_NOTE" : "CREATE_INVOICE",
      engineMode: "local",
      partyId: party.id,
      partyName: party.name,
      selfCorrections,
      clarificationMessage: `${party.name} mila, par koi item ya quantity nahi mili.`,
      responseText: buildStaticResponse(
        `${party.name} ke liye item aur quantity bolein.`,
        `${party.name} के लिए सामान और मात्रा बोलें।`,
        `Please specify items and quantities for ${party.name}.`
      ),
      normalizedInput: norm,
      rawInput,
    };
  }

  for (const l of orderLines) {
    l.discountPct = discountPct;
  }

  const draftInput: DraftInvoice = {
    type: isCreditNote ? "CREDIT_NOTE" : "TAX_INVOICE",
    partyId: party.id,
    lines: orderLines.map((l) => ({
      skuId: l.skuId,
      qty: l.qty,
      unitPrice: l.unitPrice,
      discountPct: l.discountPct,
    })),
    paymentMode,
    rawTranscript: rawInput,
  };

  const evalRes = evaluateDraftAction(draftInput, biz);
  const intent = isCreditNote ? "CREDIT_NOTE" : inlinePayment ? "COMPOUND_ORDER" : "CREATE_INVOICE";

  return {
    status: "OK",
    intent,
    engineMode: "local",
    partyId: party.id,
    partyName: party.name,
    lines: orderLines,
    paymentMode,
    inlinePayment,
    draft: evalRes,
    selfCorrections,
    responseText: buildDraftResponse(evalRes, intent, inlinePayment),
    normalizedInput: norm,
    rawInput,
  };
}
