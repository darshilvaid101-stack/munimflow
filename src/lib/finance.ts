import type {
  BusinessWorkspace,
  DraftInvoice,
  DraftEvaluation,
  InvoiceLine,
  StockWarning,
  CreditWarning,
  MarginWarning,
  Invoice,
  SKU,
} from "./types";

export function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

function computeLine(
  sku: SKU,
  qty: number,
  unitPrice: number,
  discountPct: number,
  isInterState: boolean
): InvoiceLine {
  const effectivePrice = r2(unitPrice * (1 - discountPct / 100));
  const taxableValue = r2(qty * effectivePrice);
  const gstAmount = r2((taxableValue * sku.gstPct) / 100);
  const cgst = isInterState ? 0 : r2(gstAmount / 2);
  const sgst = isInterState ? 0 : r2(gstAmount / 2);
  const igst = isInterState ? gstAmount : 0;
  const lineTotal = r2(taxableValue + cgst + sgst + igst);
  const lineProfit = r2((effectivePrice - sku.costPrice) * qty);
  const lineMarginPct = taxableValue > 0 ? r2((lineProfit / taxableValue) * 100) : 0;

  return {
    skuId: sku.id,
    skuName: sku.name,
    hsn: sku.hsn,
    qty,
    unit: sku.unit,
    unitPrice: effectivePrice,
    discountPct,
    taxableValue,
    gstPct: sku.gstPct,
    cgst,
    sgst,
    igst,
    lineTotal,
    costPrice: sku.costPrice,
    lineProfit,
    lineMarginPct,
  };
}

export function getEffectiveSkuRate(
  biz: BusinessWorkspace,
  partyId: string,
  sku: SKU
): number {
  const custom = biz.rateCards.find(
    (rc) => rc.partyId === partyId && rc.skuId === sku.id
  );
  return custom ? custom.rate : sku.defaultRate;
}

export function evaluateDraftAction(
  draft: DraftInvoice,
  biz: BusinessWorkspace
): DraftEvaluation {
  const party = biz.parties.find((p) => p.id === draft.partyId);
  if (!party) throw new Error(`Party ${draft.partyId} not found`);

  const isInterState = party.stateCode !== biz.profile.stateCode;
  const lines: InvoiceLine[] = [];
  const stockWarnings: StockWarning[] = [];
  const marginWarnings: MarginWarning[] = [];

  for (const dl of draft.lines) {
    const sku = biz.skus.find((s) => s.id === dl.skuId);
    if (!sku) throw new Error(`SKU ${dl.skuId} not found`);

    const line = computeLine(sku, dl.qty, dl.unitPrice, dl.discountPct, isInterState);
    lines.push(line);

    if (draft.type === "TAX_INVOICE" && dl.qty > sku.stock) {
      stockWarnings.push({
        skuId: sku.id,
        skuName: sku.name,
        requested: dl.qty,
        available: sku.stock,
      });
    }

    if (draft.type === "TAX_INVOICE") {
      const minMarginPct = sku.minMarginPct ?? biz.profile.defaultMinMarginPct;
      const minAllowedPrice = r2(sku.costPrice * (1 + minMarginPct / 100));
      const effectivePrice = line.unitPrice;

      if (effectivePrice < minAllowedPrice) {
        const safeDiscountFromRate =
          dl.unitPrice > 0
            ? r2(((dl.unitPrice - minAllowedPrice) / dl.unitPrice) * 100)
            : 0;

        marginWarnings.push({
          skuId: sku.id,
          skuName: sku.name,
          effectiveUnitPrice: effectivePrice,
          costPrice: sku.costPrice,
          minMarginPct,
          actualMarginPct:
            effectivePrice > 0
              ? r2(((effectivePrice - sku.costPrice) / effectivePrice) * 100)
              : 0,
          maxSafeDiscountPct: Math.max(0, safeDiscountFromRate),
          leakagePerUnit: r2(minAllowedPrice - effectivePrice),
          belowCost: effectivePrice < sku.costPrice,
        });
      }
    }
  }

  const totalTaxableValue = r2(lines.reduce((s, l) => s + l.taxableValue, 0));
  const totalCgst = r2(lines.reduce((s, l) => s + l.cgst, 0));
  const totalSgst = r2(lines.reduce((s, l) => s + l.sgst, 0));
  const totalIgst = r2(lines.reduce((s, l) => s + l.igst, 0));
  const grandTotal = r2(totalTaxableValue + totalCgst + totalSgst + totalIgst);
  const grossProfit = r2(lines.reduce((s, l) => s + l.lineProfit, 0));
  const marginPct =
    totalTaxableValue > 0 ? r2((grossProfit / totalTaxableValue) * 100) : 0;

  let creditWarning: CreditWarning | null = null;
  if (draft.type === "TAX_INVOICE" && draft.paymentMode === "CREDIT") {
    const projectedBalance = r2(party.balance + grandTotal);
    if (projectedBalance > party.creditLimit) {
      creditWarning = {
        partyId: party.id,
        partyName: party.name,
        currentBalance: party.balance,
        projectedBalance,
        creditLimit: party.creditLimit,
        overduedays: party.oldestOverdueDays,
      };
    }
  }

  const invoice: Omit<Invoice, "id" | "invoiceNumber" | "createdAt"> = {
    type: draft.type,
    date: new Date().toISOString().slice(0, 10),
    partyId: party.id,
    partyName: party.name,
    partyGstin: party.gstin,
    partyStateCode: party.stateCode,
    lines,
    totalTaxableValue,
    totalCgst,
    totalSgst,
    totalIgst,
    grandTotal,
    grossProfit,
    marginPct,
    paymentMode: draft.paymentMode,
    status:
      draft.type === "CREDIT_NOTE"
        ? "CREDITED"
        : draft.paymentMode === "COD"
          ? "COD"
          : draft.paymentMode === "CREDIT"
            ? "UNPAID"
            : "PAID",
    rawTranscript: draft.rawTranscript,
  };

  return { invoice, stockWarnings, creditWarning, marginWarnings };
}
