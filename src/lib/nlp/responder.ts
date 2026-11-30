import type { DraftEvaluation, VoiceIntent } from "../types";

function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-IN");
}

export function buildDraftResponse(
  evalResult: DraftEvaluation,
  intent: VoiceIntent,
  inlinePayment?: { amount: number }
): { hinglish: string; hindi: string; english: string } {
  const { invoice, stockWarnings, creditWarning, marginWarnings } = evalResult;
  const isCreditNote = intent === "CREDIT_NOTE" || invoice.type === "CREDIT_NOTE";

  const alertsHi: string[] = [];
  const alertsEn: string[] = [];

  if (stockWarnings.length > 0) {
    const sw = stockWarnings[0];
    alertsHi.push(`${sw.skuName} ka stock sirf ${sw.available} hai (${sw.requested} maanga)`);
    alertsEn.push(`${sw.skuName} has only ${sw.available} in stock (${sw.requested} requested)`);
  }
  if (marginWarnings.length > 0) {
    const mw = marginWarnings[0];
    alertsHi.push(
      `${mw.skuName} par margin floor toot raha hai (max safe discount ${mw.maxSafeDiscountPct}%)`
    );
    alertsEn.push(
      `${mw.skuName} breaches margin floor (max safe discount ${mw.maxSafeDiscountPct}%)`
    );
  }
  if (creditWarning) {
    alertsHi.push(
      `credit limit ₹${fmt(creditWarning.creditLimit)} cross ho rahi hai`
    );
    alertsEn.push(
      `credit limit of ₹${fmt(creditWarning.creditLimit)} exceeded`
    );
  }

  const payHi = inlinePayment ? `₹${fmt(inlinePayment.amount)} jama aur ` : "";
  const payEn = inlinePayment ? `₹${fmt(inlinePayment.amount)} payment and ` : "";

  if (isCreditNote) {
    return {
      hinglish: `${invoice.partyName} ke liye ₹${fmt(invoice.grandTotal)} ka Credit Note draft ready hai. Confirm karein?`,
      hindi: `${invoice.partyName} के लिए ₹${fmt(invoice.grandTotal)} का क्रेडिट नोट तैयार है। कन्फर्म करें?`,
      english: `Credit Note draft of ₹${fmt(invoice.grandTotal)} ready for ${invoice.partyName}. Confirm?`,
    };
  }

  const alertTailHi = alertsHi.length > 0 ? ` Alert: ${alertsHi.join(", ")}.` : " Confirm karein?";
  const alertTailEn = alertsEn.length > 0 ? ` Alert: ${alertsEn.join(", ")}.` : " Confirm?";

  return {
    hinglish: `${invoice.partyName} ke liye ${payHi}₹${fmt(invoice.grandTotal)} ka bill draft ready hai.${alertTailHi}`,
    hindi: `${invoice.partyName} के लिए ₹${fmt(invoice.grandTotal)} का बिल तैयार है।${alertsHi.length > 0 ? " कृपया अलर्ट देखें।" : " कन्फर्म करें?"}`,
    english: `${payEn}₹${fmt(invoice.grandTotal)} invoice draft ready for ${invoice.partyName}.${alertTailEn}`,
  };
}

export function buildStaticResponse(
  hinglish: string,
  hindi: string,
  english: string
): { hinglish: string; hindi: string; english: string } {
  return { hinglish, hindi, english };
}
