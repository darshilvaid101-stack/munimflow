const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];

const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function twoDigits(n: number): string {
  if (n === 0) return "";
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o > 0 ? `${TENS[t]}-${ONES[o]}` : TENS[t];
}

function threeDigits(n: number): string {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (h > 0 && rem > 0) return `${ONES[h]} Hundred ${twoDigits(rem)}`;
  if (h > 0) return `${ONES[h]} Hundred`;
  return twoDigits(rem);
}

function integerToIndianWords(num: number): string {
  if (num === 0) return "Zero";
  const parts: string[] = [];

  const crore = Math.floor(num / 10000000);
  const remAfterCrore = num % 10000000;
  if (crore > 0) parts.push(`${integerToIndianWords(crore)} Crore`);

  const lakh = Math.floor(remAfterCrore / 100000);
  const remAfterLakh = remAfterCrore % 100000;
  if (lakh > 0) parts.push(`${twoDigits(lakh)} Lakh`);

  const thousand = Math.floor(remAfterLakh / 1000);
  const remAfterThousand = remAfterLakh % 1000;
  if (thousand > 0) parts.push(`${twoDigits(thousand)} Thousand`);

  if (remAfterThousand > 0) parts.push(threeDigits(remAfterThousand));

  return parts.join(" ");
}

export function amountToIndianWords(amount: number): string {
  const rounded = Math.round(Math.max(0, amount) * 100) / 100;
  const rupees = Math.floor(rounded);
  const paise = Math.round((rounded - rupees) * 100);

  const rupeeStr = `${integerToIndianWords(rupees)} ${
    rupees === 1 ? "Rupee" : "Rupees"
  }`;
  if (paise > 0) {
    return `${rupeeStr} and ${twoDigits(paise)} Paise Only`;
  }
  return `${rupeeStr} Only`;
}
