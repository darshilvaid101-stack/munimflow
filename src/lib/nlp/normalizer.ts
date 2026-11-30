import type { SelfCorrection } from "../types";

const DEVANAGARI_VOWELS: Record<string, string> = {
  अ: "a",
  आ: "aa",
  इ: "i",
  ई: "ee",
  उ: "u",
  ऊ: "oo",
  ऋ: "ri",
  ए: "e",
  ऐ: "ai",
  ओ: "o",
  औ: "au",
  अं: "an",
  अः: "ah",
};

const DEVANAGARI_MATRAS: Record<string, string> = {
  "ा": "aa",
  "ि": "i",
  "ी": "ee",
  "ु": "u",
  "ू": "oo",
  "ृ": "ri",
  "े": "e",
  "ै": "ai",
  "ो": "o",
  "ौ": "au",
  "ं": "n",
  "ँ": "n",
  "ः": "h",
  "्": "",
  "़": "",
};

const DEVANAGARI_CONSONANTS: Record<string, string> = {
  क: "k",
  ख: "kh",
  ग: "g",
  घ: "gh",
  ङ: "ng",
  च: "ch",
  छ: "chh",
  ज: "j",
  झ: "jh",
  ञ: "ny",
  ट: "t",
  ठ: "th",
  ड: "d",
  ढ: "dh",
  ण: "n",
  त: "t",
  थ: "th",
  द: "d",
  ध: "dh",
  न: "n",
  प: "p",
  फ: "ph",
  ब: "b",
  भ: "bh",
  म: "m",
  य: "y",
  र: "r",
  ल: "l",
  व: "v",
  श: "sh",
  ष: "sh",
  स: "s",
  ह: "h",
  क़: "q",
  ख़: "kh",
  ग़: "g",
  ज़: "z",
  ड़: "r",
  ढ़: "rh",
  फ़: "f",
};

const DEVANAGARI_DIGITS: Record<string, string> = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
};

const DEVANAGARI_WORD_OVERRIDES: Array<[RegExp, string]> = [
  [/शर्मा/g, "sharma"],
  [/बालाजी/g, "balaji"],
  [/गुप्ता/g, "gupta"],
  [/महालक्ष्मी/g, "mahalaxmi"],
  [/वर्मा/g, "verma"],
  [/पटेल/g, "patel"],
  [/अग्रवाल/g, "agarwal"],
  [/पार्ले[\s-]*जी/g, "parle-g"],
  [/पार्ले/g, "parle"],
  [/फॉर्च्यून/g, "fortune"],
  [/अमूल/g, "amul"],
  [/आशीर्वाद/g, "aashirvaad"],
  [/आटा/g, "atta"],
  [/नमक/g, "namak"],
  [/मक्खन/g, "makkhan"],
  [/तेल/g, "tel"],
  [/बिस्कुट/g, "biscuit"],
  [/पाइप/g, "pipe"],
  [/पेटी/g, "peti"],
  [/पेटियां/g, "peti"],
  [/डिब्बा/g, "dabba"],
  [/डब्बा/g, "dabba"],
  [/बोरा/g, "bora"],
  [/बोरी/g, "bora"],
  [/बंडल/g, "bundle"],
  [/प्रतिशत/g, "percent"],
  [/परसेंट/g, "percent"],
  [/डिस्काउंट/g, "discount"],
  [/उधार/g, "udhaar"],
  [/वापस/g, "wapas"],
  [/वापसी/g, "wapas"],
  [/रिटर्न/g, "return"],
  [/बिल/g, "bill"],
  [/जीएसटी/g, "gst"],
  [/नहीं/g, "nahi"],
  [/सॉरी/g, "sorry"],
  [/गलत/g, "galat"],
  [/जमा/g, "jama"],
  [/जी/g, "ji"],
  [/को/g, "ko"],
  [/का/g, "ka"],
  [/की/g, "ki"],
  [/के/g, "ke"],
  [/और/g, "aur"],
  [/कर\s*दो/g, "kar do"],
  [/भेज\s*दो/g, "bhej do"],
  [/हज़ार/g, "hazaar"],
  [/हजार/g, "hazaar"],
  [/लाख/g, "lakh"],
  [/सौ/g, "sau"],
];

export function transliterateDevanagari(input: string): string {
  if (!/[\u0900-\u097F]/.test(input)) {
    return input;
  }

  let text = input;
  for (const [re, rep] of DEVANAGARI_WORD_OVERRIDES) {
    text = text.replace(re, rep);
  }

  let out = "";
  const chars = Array.from(text);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (DEVANAGARI_DIGITS[ch]) {
      out += DEVANAGARI_DIGITS[ch];
      continue;
    }
    if (DEVANAGARI_VOWELS[ch]) {
      out += DEVANAGARI_VOWELS[ch];
      continue;
    }
    if (DEVANAGARI_CONSONANTS[ch]) {
      out += DEVANAGARI_CONSONANTS[ch];
      const next = chars[i + 1];
      const isNextMatra = next && DEVANAGARI_MATRAS[next] !== undefined;
      const isNextSpaceOrEnd = !next || /[\s.,!?;:\-]/.test(next);
      if (!isNextMatra && !isNextSpaceOrEnd && DEVANAGARI_CONSONANTS[next]) {
        out += "a";
      } else if (!isNextMatra && isNextSpaceOrEnd && ch !== "य") {
        out += "a";
      }
      continue;
    }
    if (DEVANAGARI_MATRAS[ch] !== undefined) {
      out += DEVANAGARI_MATRAS[ch];
      continue;
    }
    if (ch === "।") {
      out += " ";
      continue;
    }
    out += ch;
  }

  return out.replace(/\s+/g, " ").trim();
}

const NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  shunya: 0,
  ek: 1,
  one: 1,
  do: 2,
  two: 2,
  teen: 3,
  three: 3,
  char: 4,
  chaar: 4,
  four: 4,
  paanch: 5,
  panch: 5,
  five: 5,
  chhe: 6,
  che: 6,
  six: 6,
  saat: 7,
  sat: 7,
  seven: 7,
  aath: 8,
  ath: 8,
  eight: 8,
  nau: 9,
  nine: 9,
  das: 10,
  ten: 10,
  gyarah: 11,
  eleven: 11,
  barah: 12,
  twelve: 12,
  terah: 13,
  thirteen: 13,
  chaudah: 14,
  fourteen: 14,
  pandrah: 15,
  fifteen: 15,
  solah: 16,
  sixteen: 16,
  satrah: 17,
  seventeen: 17,
  atharah: 18,
  eighteen: 18,
  unnees: 19,
  nineteen: 19,
  bees: 20,
  twenty: 20,
  pachchees: 25,
  pachees: 25,
  tees: 30,
  thirty: 30,
  chalees: 40,
  forty: 40,
  pachaas: 50,
  pachas: 50,
  fifty: 50,
  saath: 60,
  sixty: 60,
  sattar: 70,
  seventy: 70,
  assi: 80,
  eighty: 80,
  nabbe: 90,
  ninety: 90,
  sau: 100,
  hundred: 100,
  dedh: 1.5,
  dhai: 2.5,
};

export function normalizeNumbers(input: string): string {
  let text = input.replace(/(\d+),(\d+)/g, "$1$2");
  text = text.replace(/(\d+(?:\.\d+)?)\s*(?:lakh|lac)\b/gi, (_, n) =>
    String(Math.round(parseFloat(n) * 100000))
  );
  text = text.replace(/(\d+(?:\.\d+)?)\s*(?:hazaar|hajar|thousand|k)\b/gi, (_, n) =>
    String(Math.round(parseFloat(n) * 1000))
  );
  text = text.replace(/(\d+(?:\.\d+)?)\s*(?:sau|hundred)\b/gi, (_, n) =>
    String(Math.round(parseFloat(n) * 100))
  );

  const tokens = text.split(/\s+/);
  const result: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const raw = tokens[i];
    const clean = raw.toLowerCase().replace(/[^a-z0-9.]/g, "");
    const nextRaw = tokens[i + 1]?.toLowerCase().replace(/[^a-z]/g, "") || "";
    const prevClean = result[result.length - 1]?.toLowerCase() || "";

    if (NUMBER_WORDS[clean] !== undefined) {
      const val = NUMBER_WORDS[clean];
      if (clean === "do" && ["kar", "bhej", "daal", "de", "rakh", "mark", "bana"].includes(prevClean)) {
        result.push(raw);
        continue;
      }
      if (nextRaw === "hazaar" || nextRaw === "hajar" || nextRaw === "thousand") {
        result.push(String(Math.round(val * 1000)));
        i++;
        continue;
      }
      if (nextRaw === "lakh" || nextRaw === "lac") {
        result.push(String(Math.round(val * 100000)));
        i++;
        continue;
      }
      if (nextRaw === "sau" || nextRaw === "hundred") {
        result.push(String(Math.round(val * 100)));
        i++;
        continue;
      }
      result.push(String(val));
      continue;
    }

    result.push(raw);
  }

  return result.join(" ");
}

const FILLER_REGEX =
  /\b(arre|arey|bhai|bhaiya|suno|dekho|achha|accha|ji\s+haan|woh|please|kindly|yaar|boss|sir)\b/gi;

export function stripFillers(input: string): string {
  return input
    .replace(FILLER_REGEX, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const UNIT_MAP: Array<[RegExp, string]> = [
  [/\b(?:peti|petis|petiyan|case|cases|carton|cartons)\b/gi, "peti"],
  [/\b(?:dabba|dabbe|dabbas|dibba|dibbe|box|boxes)\b/gi, "dabba"],
  [/\b(?:bora|bori|boras|bag|bags|katta|kattas)\b/gi, "bora"],
  [/\b(?:bundle|bundles)\b/gi, "bundle"],
  [/\b(?:pcs|piece|pieces|unit|units)\b/gi, "pcs"],
];

export function normalizeUnits(input: string): string {
  let out = input;
  for (const [re, target] of UNIT_MAP) {
    out = out.replace(re, target);
  }
  return out;
}

export function resolveSelfCorrections(input: string): {
  resolved: string;
  selfCorrections: SelfCorrection[];
} {
  const selfCorrections: SelfCorrection[] = [];
  let text = input.replace(/\.{2,}/g, " ");

  const qtyItemPivot =
    /(\b\d+\s+(?:peti|dabba|bora|bundle|pcs)?(?:\s+[a-z0-9-]+){0,2}?)[,\s]+(?:(?:nahi|sorry|galat|actually|make\s+it|change\s+to)[,\s]+)+(\d+(?:\s+(?:peti|dabba|bora|bundle|pcs))?(?:\s+[a-z0-9-]+){0,2})/gi;

  text = text.replace(qtyItemPivot, (_, before: string, after: string) => {
    const beforeClean = before.trim();
    const afterClean = after.trim();
    selfCorrections.push({ from: beforeClean, to: afterClean });

    const beforeUnitMatch = beforeClean.match(/\b(peti|dabba|bora|bundle|pcs)\b/i);
    const afterHasUnit = /\b(peti|dabba|bora|bundle|pcs)\b/i.test(afterClean);
    const afterWords = afterClean.split(/\s+/);
    const afterIsQtyOnly = afterWords.length === 1 && /^\d+$/.test(afterWords[0]);

    if (afterIsQtyOnly) {
      const beforeWithoutQty = beforeClean.replace(/^\d+\s*/, "");
      return `${afterClean} ${beforeWithoutQty}`;
    }
    if (!afterHasUnit && beforeUnitMatch) {
      const m = afterClean.match(/^(\d+)\s+(.+)$/);
      if (m) {
        return `${m[1]} ${beforeUnitMatch[1]} ${m[2]}`;
      }
    }
    return afterClean;
  });

  const simpleQtyPivot =
    /(\b\d+)[,\s]+(?:(?:nahi|sorry|galat|make\s+it|actually|change\s+to)[,\s]+)+(\d+\b)/gi;
  text = text.replace(simpleQtyPivot, (_, fromNum: string, toNum: string) => {
    selfCorrections.push({ from: fromNum, to: toNum });
    return toNum;
  });

  const cancelItemRe =
    /(\b\d+\s+(?:peti|dabba|bora|bundle|pcs)?\s*[a-z0-9-]+(?:\s+[a-z0-9-]+){0,2}?)\s+(?:cancel|hata\s*do|mat\s+bhejna|rehne\s+do)\b/gi;
  text = text.replace(cancelItemRe, (_, dropped: string) => {
    selfCorrections.push({ from: dropped.trim(), to: "cancelled" });
    return "";
  });

  return {
    resolved: text.replace(/\s+/g, " ").trim(),
    selfCorrections,
  };
}

export function normalizeTranscript(raw: string): {
  normalized: string;
  selfCorrections: SelfCorrection[];
} {
  const transliterated = transliterateDevanagari(raw);
  const lower = transliterated.toLowerCase();
  const numNorm = normalizeNumbers(lower);
  const unitNorm = normalizeUnits(numNorm);
  const noFillers = stripFillers(unitNorm);
  const { resolved, selfCorrections } = resolveSelfCorrections(noFillers);
  return { normalized: resolved, selfCorrections };
}
