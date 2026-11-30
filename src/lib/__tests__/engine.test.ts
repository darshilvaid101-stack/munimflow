import assert from "node:assert/strict";
import { store, createBusiness } from "../store";
import { parseVoiceLocally } from "../nlp/localParser";
import { commitAction } from "../actions";
import {
  generateGstr1Json,
  generateTallyXml,
  parseTallyMasterXml,
  SAMPLE_TALLY_MASTER_XML,
} from "../compliance";
import { amountToIndianWords } from "../numToWords";
import type { DraftInvoice } from "../types";

function runTests() {
  store.resetStore();
  let passed = 0;

  function test(name: string, fn: () => void) {
    fn();
    passed++;
    console.log(`PASS: ${name}`);
  }

  test("1. Compound payment + multi-SKU order + mid-sentence self-correction + stock & credit warnings", () => {
    store.resetStore();
    const biz = store.getActiveBusiness();
    const res = parseVoiceLocally(
      "Sharma ji ne 15,000 UPI bheja, aur unko 15 peti Fortune oil, 12 dabba Amul butter nahi sorry 8 dabba Amul butter, aur 5 peti Parle-G bhej do",
      biz
    );
    assert.equal(res.status, "OK");
    assert.equal(res.intent, "COMPOUND_ORDER");
    assert.equal(res.partyId, "party-1");
    assert.equal(res.inlinePayment?.amount, 15000);
    assert.ok(res.selfCorrections.length >= 1);
    assert.ok(res.draft);
    const butterLine = res.draft.invoice.lines.find((l) => l.skuId === "sku-2");
    assert.equal(butterLine?.qty, 8);
    assert.ok(res.draft.stockWarnings.some((w) => w.skuId === "sku-2" && w.available === 6));
    assert.ok(res.draft.creditWarning !== null);
  });

  test("2. Margin floor protection alert (10% discount below floor + max safe discount calculation)", () => {
    store.resetStore();
    const biz = store.getActiveBusiness();
    const res = parseVoiceLocally(
      "Sharma ji ko 10 peti Fortune oil 10 percent discount pe bhej do",
      biz
    );
    assert.equal(res.status, "OK");
    assert.ok(res.draft);
    assert.ok(res.draft.marginWarnings.length === 1);
    const mw = res.draft.marginWarnings[0];
    assert.equal(mw.skuId, "sku-1");
    assert.ok(mw.belowCost);
    assert.ok(mw.maxSafeDiscountPct >= 0 && mw.maxSafeDiscountPct < 10);
  });

  test("3. Voice refinement (Amul 6 kar do, Cash on Delivery mark karo)", () => {
    store.resetStore();
    const biz = store.getActiveBusiness();
    const initialDraft: DraftInvoice = {
      type: "TAX_INVOICE",
      partyId: "party-1",
      lines: [
        { skuId: "sku-1", qty: 10, unitPrice: 1680, discountPct: 0 },
        { skuId: "sku-2", qty: 8, unitPrice: 285, discountPct: 0 },
      ],
      paymentMode: "CREDIT",
      rawTranscript: "initial",
    };
    const res = parseVoiceLocally(
      "Amul 6 kar do, Cash on Delivery mark karo",
      biz,
      initialDraft
    );
    assert.equal(res.status, "OK");
    assert.equal(res.intent, "REFINE_DRAFT");
    assert.equal(res.paymentMode, "COD");
    const butterLine = res.draft?.invoice.lines.find((l) => l.skuId === "sku-2");
    assert.equal(butterLine?.qty, 6);
    assert.equal(res.draft?.stockWarnings.length, 0);
    assert.equal(res.draft?.creditWarning, null);
  });

  test("4. Ambiguous party disambiguation (Gupta ji)", () => {
    store.resetStore();
    const biz = store.getActiveBusiness();
    const res = parseVoiceLocally("Gupta ji ko 5 peti Fortune oil bhej do", biz);
    assert.equal(res.status, "NEEDS_CLARIFICATION");
    assert.ok((res.disambiguationOptions?.length || 0) >= 2);
  });

  test("5. Devanagari Hindi input (शर्मा जी को 10 पेटी पार्ले जी बिल कर दो)", () => {
    store.resetStore();
    const biz = store.getActiveBusiness();
    const res = parseVoiceLocally("शर्मा जी को 10 पेटी पार्ले जी बिल कर दो", biz);
    assert.equal(res.status, "OK");
    assert.equal(res.partyId, "party-1");
    assert.ok(res.draft?.invoice.lines.some((l) => l.skuId === "sku-3" && l.qty === 10));
  });

  test("6. Self-learning alias taught by voice and immediately billed on the next turn", () => {
    store.resetStore();
    const biz = store.getActiveBusiness();
    const teachRes = parseVoiceLocally("Lal dabba matlab Amul Butter hai", biz);
    assert.equal(teachRes.status, "OK");
    assert.equal(teachRes.intent, "TEACH_MEMORY");
    commitAction(biz, {
      type: "COMMIT_TEACH_MEMORY",
      teachMemory: {
        kind: "ALIAS",
        spokenPhrase: teachRes.teachMemory!.phrase,
        targetType: "SKU",
        targetId: String(teachRes.teachMemory!.value),
        targetName: teachRes.teachMemory!.targetName,
        value: teachRes.teachMemory!.value,
      },
    });
    const billRes = parseVoiceLocally("Balaji ko 3 lal dabba bhej do", biz);
    assert.equal(billRes.status, "OK");
    assert.equal(billRes.partyId, "party-2");
    assert.ok(billRes.draft?.invoice.lines.some((l) => l.skuId === "sku-2" && l.qty === 3));
  });

  test("7. Voice Credit Note (sales return) + Voice-created new Party/SKU inside a new workspace", () => {
    const newBiz = createBusiness("empty", "Test Traders", { stateCode: "23" });
    const partyParse = parseVoiceLocally(
      "Naya party add karo: Verma Traders, Indore, credit limit 75000",
      newBiz
    );
    assert.equal(partyParse.status, "OK");
    assert.equal(partyParse.intent, "CREATE_ENTITY");
    commitAction(newBiz, {
      type: "COMMIT_CREATE_ENTITY",
      createEntity: partyParse.createEntity!,
    });
    assert.equal(newBiz.parties.length, 1);

    const skuParse = parseVoiceLocally(
      "Naya product add karo: Maggi 12-pack peti, rate 160, cost 140, stock 30, GST 12 percent",
      newBiz
    );
    assert.equal(skuParse.status, "OK");
    assert.equal(skuParse.intent, "CREATE_ENTITY");
    commitAction(newBiz, {
      type: "COMMIT_CREATE_ENTITY",
      createEntity: skuParse.createEntity!,
    });
    assert.equal(newBiz.skus.length, 1);

    const cnParse = parseVoiceLocally("Verma Traders se 4 peti Maggi wapas aaya", newBiz);
    assert.equal(cnParse.status, "OK");
    assert.equal(cnParse.intent, "CREDIT_NOTE");
    assert.equal(cnParse.draft?.invoice.type, "CREDIT_NOTE");
    commitAction(newBiz, {
      type: "COMMIT_CREDIT_NOTE",
      draftInvoice: {
        type: "CREDIT_NOTE",
        partyId: newBiz.parties[0].id,
        lines: cnParse.draft!.invoice.lines.map((l) => ({
          skuId: l.skuId,
          qty: l.qty,
          unitPrice: l.unitPrice,
          discountPct: l.discountPct,
        })),
        paymentMode: "CREDIT",
        rawTranscript: cnParse.rawInput,
      },
    });
    assert.equal(newBiz.skus[0].stock, 34);
  });

  test("8. Inter-state IGST calculation + Tally Master XML import + GSTR-1 export", () => {
    store.resetStore();
    const biz = store.getActiveBusiness();
    const interRes = parseVoiceLocally(
      "Mahalaxmi ko 5 peti Fortune oil bhej do",
      biz
    );
    assert.equal(interRes.status, "OK");
    assert.ok(interRes.draft);
    assert.equal(interRes.draft.invoice.totalCgst, 0);
    assert.equal(interRes.draft.invoice.totalSgst, 0);
    assert.ok(interRes.draft.invoice.totalIgst > 0);

    const parsedMaster = parseTallyMasterXml(SAMPLE_TALLY_MASTER_XML);
    assert.equal(parsedMaster.parties.length, 1);
    assert.equal(parsedMaster.skus.length, 1);

    const tallyXml = generateTallyXml(biz);
    assert.ok(tallyXml.includes("<ENVELOPE>") && tallyXml.includes("INV-001"));

    const gstr1 = generateGstr1Json(biz) as { gstin: string; b2b: unknown[] };
    assert.equal(gstr1.gstin, biz.profile.gstin);
    assert.ok(gstr1.b2b.length >= 1);
  });

  test("9. Garbled/noisy input safety check", () => {
    store.resetStore();
    const biz = store.getActiveBusiness();
    const res = parseVoiceLocally("blah blah hmm xyz ???", biz);
    assert.equal(res.status, "LOW_CONFIDENCE");
    assert.equal(res.draft, undefined);
  });

  test("10. Indian number-to-words & invoice-linked UPI payment settlement", () => {
    assert.equal(amountToIndianWords(46015), "Forty-Six Thousand Fifteen Rupees Only");
    assert.equal(amountToIndianWords(125.5), "One Hundred Twenty-Five Rupees and Fifty Paise Only");
    assert.equal(amountToIndianWords(100000), "One Lakh Rupees Only");

    store.resetStore();
    const biz = store.getActiveBusiness();
    const targetInv = biz.invoices[0];
    const partyBefore = biz.parties.find((p) => p.id === targetInv.partyId)!;
    const balBefore = partyBefore.balance;
    commitAction(biz, {
      type: "COMMIT_PAYMENT",
      payment: {
        partyId: targetInv.partyId,
        invoiceId: targetInv.id,
        amount: targetInv.grandTotal,
        mode: "UPI",
      },
    });
    assert.equal(targetInv.status, "PAID");
    assert.ok(partyBefore.balance < balBefore);
  });

  console.log(`\nAll ${passed} tests passed!`);
}

runTests();
