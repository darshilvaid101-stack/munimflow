import type { Party, SKU, DisambiguationOption } from "../types";

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0)
  );
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

function scoreMatch(query: string, candidate: string): number {
  const q = query.toLowerCase().trim();
  const c = candidate.toLowerCase().trim();
  if (!q || !c) return 0;
  if (q === c) return 1.0;
  if (q.includes(c) || c.includes(q)) {
    const ratio = Math.min(q.length, c.length) / Math.max(q.length, c.length);
    return Math.max(0.78, 0.85 + ratio * 0.15);
  }

  const qTokens = q.split(/[\s\-()]+/).filter(Boolean);
  const cTokens = c.split(/[\s\-()]+/).filter(Boolean);
  const overlap = qTokens.filter((qt) =>
    cTokens.some((ct) => ct === qt || levenshtein(qt, ct) <= 1)
  ).length;
  const tokenScore =
    cTokens.length > 0 ? overlap / Math.max(qTokens.length, cTokens.length) : 0;

  const dist = levenshtein(q, c);
  const maxLen = Math.max(q.length, c.length);
  const levScore = maxLen > 0 ? 1 - dist / maxLen : 0;

  return Math.max(tokenScore * 0.9, levScore);
}

export interface PartyMatchResult {
  party: Party | null;
  ambiguous: boolean;
  options: DisambiguationOption[];
}

export function matchParty(query: string, parties: Party[]): PartyMatchResult {
  const q = query.toLowerCase().trim();
  if (!q || parties.length === 0) {
    return { party: null, ambiguous: false, options: [] };
  }

  const scored: Array<{ party: Party; score: number; exactNameHit: boolean }> = [];

  for (const p of parties) {
    const candidates = [p.name, ...p.aliases, p.city ? `${p.name} ${p.city}` : ""].filter(Boolean);
    let best = 0;
    let exactNameHit = false;
    for (const cand of candidates) {
      const cLower = cand.toLowerCase();
      if (q.includes(cLower) && cLower.length >= 4) {
        const s = Math.min(1, 0.85 + cLower.length * 0.01);
        if (s > best) best = s;
        if (cLower === p.name.toLowerCase() || (p.city && q.includes(p.city.toLowerCase()))) {
          exactNameHit = true;
        }
      }
      const s = scoreMatch(q, cand);
      if (s > best) best = s;
    }

    if (p.city && q.includes(p.city.toLowerCase())) {
      best = Math.min(1, best + 0.12);
      exactNameHit = true;
    }

    if (best >= 0.62) {
      scored.push({ party: p, score: best, exactNameHit });
    }
  }

  scored.sort((a, b) => {
    if (a.exactNameHit !== b.exactNameHit) return a.exactNameHit ? -1 : 1;
    return b.score - a.score;
  });

  if (scored.length === 0) {
    return { party: null, ambiguous: false, options: [] };
  }

  if (scored.length >= 2) {
    const top = scored[0];
    const second = scored[1];
    if (!top.exactNameHit && Math.abs(top.score - second.score) <= 0.08) {
      return {
        party: null,
        ambiguous: true,
        options: scored.slice(0, 3).map((s) => ({
          id: s.party.id,
          name: s.party.name,
          detail: `${s.party.city || "Local"} · Bal ₹${s.party.balance.toLocaleString("en-IN")}`,
          score: Math.round(s.score * 100) / 100,
        })),
      };
    }
  }

  return {
    party: scored[0].party,
    ambiguous: false,
    options: [],
  };
}

export function matchSKU(query: string, skus: SKU[]): { sku: SKU | null; score: number } {
  const q = query.toLowerCase().trim();
  if (!q || skus.length === 0) return { sku: null, score: 0 };

  let bestSku: SKU | null = null;
  let bestScore = 0;

  for (const s of skus) {
    const candidates = [s.name, ...s.vernacularAliases];
    for (const cand of candidates) {
      const cLower = cand.toLowerCase();
      if (q === cLower) {
        return { sku: s, score: 1.0 };
      }
      let sc = scoreMatch(q, cand);
      if (q.includes(cLower) && cLower.length >= 3) {
        sc = Math.max(sc, 0.88 + Math.min(0.11, cLower.length * 0.005));
      }
      if (sc > bestScore) {
        bestScore = sc;
        bestSku = s;
      }
    }
  }

  return bestScore >= 0.58 ? { sku: bestSku, score: bestScore } : { sku: null, score: 0 };
}
