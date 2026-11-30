import type {
  BusinessWorkspace,
  ConfirmAction,
  Invoice,
  LedgerEntry,
  Party,
  SKU,
} from "./types";
import { evaluateDraftAction, r2 } from "./finance";
import { parseVoiceLocally } from "./nlp/localParser";

export function commitAction(
  biz: BusinessWorkspace,
  action: ConfirmAction
): { ok: true; summary: string; invoice?: Invoice } {
  const now = new Date().toISOString();

  if (action.type === "COMMIT_INVOICE" || action.type === "COMMIT_CREDIT_NOTE") {
    if (!action.draftInvoice) throw new Error("draftInvoice required");
    const draft = {
      ...action.draftInvoice,
      type: action.type === "COMMIT_CREDIT_NOTE" ? ("CREDIT_NOTE" as const) : action.draftInvoice.type,
    };
    const evalRes = evaluateDraftAction(draft, biz);
    const party = biz.parties.find((p) => p.id === draft.partyId);
    if (!party) throw new Error("Party not found");

    biz.invoiceCounter += 1;
    const prefix = draft.type === "CREDIT_NOTE" ? "CN-2026" : "MF-2026";
    const invoiceNumber = `${prefix}-${String(biz.invoiceCounter).padStart(4, "0")}`;

    const invoice: Invoice = {
      ...evalRes.invoice,
      id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      invoiceNumber,
      createdAt: now,
    };

    for (const line of invoice.lines) {
      const sku = biz.skus.find((s) => s.id === line.skuId);
      if (sku) {
        sku.stock =
          draft.type === "CREDIT_NOTE"
            ? sku.stock + line.qty
            : Math.max(0, sku.stock - line.qty);
      }
    }

    if (draft.type === "CREDIT_NOTE") {
      party.balance = Math.max(0, r2(party.balance - invoice.grandTotal));
    } else if (invoice.paymentMode === "CREDIT") {
      party.balance = r2(party.balance + invoice.grandTotal);
    }
    party.digitalBillsCount += 1;

    biz.invoices.unshift(invoice);
    biz.minutesReclaimed += 4;

    const ledgerEntry: LedgerEntry = {
      id: `led-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: draft.type === "CREDIT_NOTE" ? "CREDIT_NOTE" : "INVOICE",
      partyId: party.id,
      partyName: party.name,
      invoiceId: invoice.id,
      amount: invoice.grandTotal,
      balanceAfter: party.balance,
      note: `${draft.type === "CREDIT_NOTE" ? "Credit Note" : "Tax Invoice"} ${invoiceNumber}`,
      createdAt: now,
    };
    biz.ledger.unshift(ledgerEntry);

    return { ok: true, summary: `${invoiceNumber} committed for ${party.name}`, invoice };
  }

  if (action.type === "COMMIT_PAYMENT") {
    if (!action.payment) throw new Error("payment required");
    const party = biz.parties.find((p) => p.id === action.payment!.partyId);
    if (!party) throw new Error("Party not found");

    const amt = r2(action.payment.amount);
    const linkedInvoice = action.payment.invoiceId
      ? biz.invoices.find((i) => i.id === action.payment!.invoiceId)
      : undefined;

    if (!linkedInvoice || linkedInvoice.status === "UNPAID") {
      party.balance = Math.max(0, r2(party.balance - amt));
    }
    if (linkedInvoice) {
      linkedInvoice.status = "PAID";
      linkedInvoice.paymentMode = action.payment.mode;
    }
    if (party.balance === 0) {
      party.oldestOverdueDays = 0;
    }
    party.onTimeStreak += 1;
    party.verifiedTradeScore = Math.min(100, party.verifiedTradeScore + 2);

    biz.ledger.unshift({
      id: `led-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: "PAYMENT",
      partyId: party.id,
      partyName: party.name,
      invoiceId: linkedInvoice?.id,
      amount: amt,
      balanceAfter: party.balance,
      note: `${action.payment.mode} payment received${linkedInvoice ? ` for ${linkedInvoice.invoiceNumber}` : ""}`,
      createdAt: now,
    });

    return { ok: true, summary: `₹${amt} recorded from ${party.name}`, invoice: linkedInvoice };
  }

  if (action.type === "COMMIT_TEACH_MEMORY") {
    if (!action.teachMemory) throw new Error("teachMemory required");
    const tm = action.teachMemory;

    if (tm.kind === "ALIAS") {
      const sku = biz.skus.find((s) => s.id === tm.targetId);
      if (sku && !sku.vernacularAliases.includes(tm.spokenPhrase.toLowerCase())) {
        sku.vernacularAliases.push(tm.spokenPhrase.toLowerCase());
      }
      const party = biz.parties.find((p) => p.id === tm.targetId);
      if (party && !party.aliases.includes(tm.spokenPhrase.toLowerCase())) {
        party.aliases.push(tm.spokenPhrase.toLowerCase());
      }
    } else if (tm.kind === "RATE") {
      const rateVal = Number(tm.value);
      const [partyId, skuId] = tm.targetId.split("::");
      const existing = biz.rateCards.find((r) => r.partyId === partyId && r.skuId === skuId);
      if (existing) {
        existing.rate = rateVal;
      } else if (partyId && skuId) {
        biz.rateCards.push({ partyId, skuId, rate: rateVal });
      }
    }

    biz.learnedMemories.unshift({
      id: `mem-${Date.now()}`,
      kind: tm.kind,
      spokenPhrase: tm.spokenPhrase,
      targetType: tm.targetType,
      targetId: tm.targetId,
      targetName: tm.targetName,
      value: tm.value,
      learnedAt: now,
    });

    return { ok: true, summary: `Learned ${tm.kind}: ${tm.spokenPhrase} -> ${tm.targetName}` };
  }

  if (action.type === "COMMIT_CREATE_ENTITY") {
    if (!action.createEntity) throw new Error("createEntity required");
    const { entityType, data } = action.createEntity;

    if (entityType === "PARTY") {
      const name = String(data.name || "New Party");
      const party: Party = {
        id: `party-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        aliases: [name.toLowerCase(), name.toLowerCase().split(/\s+/)[0]].filter(Boolean),
        gstin: String(data.gstin || ""),
        stateCode: String(data.stateCode || biz.profile.stateCode || "23"),
        city: String(data.city || ""),
        phone: String(data.phone || ""),
        balance: 0,
        creditLimit: Number(data.creditLimit || 50000),
        paymentTermsDays: Number(data.paymentTermsDays || 15),
        oldestOverdueDays: 0,
        verifiedTradeScore: 75,
        digitalBillsCount: 0,
        onTimeStreak: 0,
      };
      biz.parties.push(party);
      return { ok: true, summary: `Created party ${party.name}` };
    }

    if (entityType === "SKU") {
      const name = String(data.name || "New SKU");
      const rate = Number(data.defaultRate || 100);
      const sku: SKU = {
        id: `sku-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        vernacularAliases: [name.toLowerCase(), name.toLowerCase().split(/\s+/)[0]].filter(Boolean),
        hsn: String(data.hsn || "0000"),
        unit: String(data.unit || "peti").toLowerCase(),
        costPrice: Number(data.costPrice ?? r2(rate * 0.88)),
        defaultRate: rate,
        minMarginPct: Number(data.minMarginPct ?? biz.profile.defaultMinMarginPct),
        gstPct: Number(data.gstPct ?? 12),
        stock: Number(data.stock ?? 20),
        reorderLevel: Number(data.reorderLevel ?? 5),
      };
      biz.skus.push(sku);
      return { ok: true, summary: `Created SKU ${sku.name}` };
    }
  }

  if (action.type === "COMMIT_BULK_REMINDER") {
    const minDays = action.recoveryFilter?.minOverdueDays ?? 15;
    const tone = action.recoveryFilter?.tone || "Polite";
    const explicitIds = action.recoveryFilter?.partyIds;
    const targets = explicitIds && explicitIds.length > 0
      ? biz.parties.filter((p) => explicitIds.includes(p.id) && p.balance > 0)
      : biz.parties.filter((p) => p.balance > 0 && p.oldestOverdueDays >= minDays);
    for (const p of targets) {
      biz.ledger.unshift({
        id: `led-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: "REMINDER",
        partyId: p.id,
        partyName: p.name,
        amount: p.balance,
        balanceAfter: p.balance,
        note: `${tone} WhatsApp payment reminder queued (${p.oldestOverdueDays}d overdue)`,
        createdAt: now,
      });
    }
    return { ok: true, summary: `Sent ${tone} reminders to ${targets.length} parties` };
  }

  if (action.type === "COMMIT_BATCH_APPROVE") {
    const ids = action.batchOrderIds || [];
    let count = 0;
    for (const id of ids) {
      const order = biz.inboxOrders.find((o) => o.id === id && o.status === "PENDING");
      if (!order) continue;
      const parsed = parseVoiceLocally(`${order.partyName} ${order.transcript}`, biz);
      if (parsed.status === "OK" && parsed.draft) {
        commitAction(biz, {
          type: "COMMIT_INVOICE",
          draftInvoice: {
            type: parsed.draft.invoice.type,
            partyId: parsed.draft.invoice.partyId,
            lines: parsed.draft.invoice.lines.map((l) => ({
              skuId: l.skuId,
              qty: l.qty,
              unitPrice: l.unitPrice,
              discountPct: l.discountPct,
            })),
            paymentMode: parsed.draft.invoice.paymentMode,
            rawTranscript: order.transcript,
          },
        });
        order.status = "PROCESSED";
        count++;
      }
    }
    return { ok: true, summary: `Batch-approved ${count} safe inbox orders` };
  }

  throw new Error(`Unsupported action type: ${action.type}`);
}
