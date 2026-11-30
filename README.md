# MunimFlow — Voice-First B2B Wholesale OS for India

**Scaler × Wispr Flow Hackathon ("India Runs on Voice") — Small Business Track**

- **Live Demo:** https://munimflow.vercel.app/
- **GitHub Repository:** https://github.com/darshilvaid101-stack/munimflow

MunimFlow turns messy, code-switched Indian wholesale speech (Hinglish, Devanagari Hindi, or English) into audited GST invoices, Credit Notes, live stock/credit/margin checks, TallyPrime XML vouchers, GSTR-1 filings, and WhatsApp + UPI payment links in seconds.

---

## One-Command Docker Quickstart (Zero API Keys / No `.env` Required)

```bash
git clone https://github.com/darshilvaid101-stack/munimflow.git
cd munimflow
docker compose up --build
```

Open **http://localhost:3000**.

- **Zero API Keys Required:** Starts cleanly with no `.env` file and no `GEMINI_API_KEY` or `OPENAI_API_KEY`.
- **Local Dev Alternative:** `npm install && npm run dev` (Node 20+).

---

## Optional AI Configuration & Dual-Mode Resilience Architecture

See [`.env.example`](.env.example):

```env
GEMINI_API_KEY=your_gemini_api_key_here
OPENAI_API_KEY=your_openai_api_key_here
```

| Layer | Zero-Key Mode (Default) | With Optional LLM Key |
|---|---|---|
| **Speech Input** | Wispr Flow dictation + Web Speech API (`hi-IN` / `en-IN`) | Same |
| **Intent & Entity Extraction** | Local Devanagari-to-Latin normalizer, Hinglish number/unit/self-correction resolver & Levenshtein fuzzy matcher (`src/lib/nlp/localParser.ts`) | Gemini / OpenAI structured extraction with automatic local fallback (`src/lib/nlp/llmParser.ts`) |
| **Pricing, GST, Credit & Margin Math** | 100% deterministic paisa-safe financial engine (`src/lib/finance.ts`) — zero LLM math | Same deterministic engine |

---

## 3-Minute Judge Walkthrough Checklist

1. **Compound Self-Correcting Order + Guardrails:** Click **`Compound + Credit/Stock Alert`** in the Voice Cockpit (or dictate via Wispr Flow). Observe `₹15,000 UPI` payment detection, automatic mid-sentence self-correction (`20 → 25 peti`), stock alert (`Amul Butter`), and credit limit breach warning.
2. **Voice Edit + GST PDF with Scannable UPI QR:** Click **`Voice Edit (Fix & COD)`** (`"Amul 6 kar do, Cash on Delivery mark karo"`), confirm, then click **`View GST PDF`** and **`Open WhatsApp + UPI Dispatch`** to preview/download the GST Tax Invoice PDF with Indian Rupee words (`numToWords`) and live UPI QR settlement.
3. **Margin Floor Protection:** Click **`Margin Floor Catch`**, inspect the below-cost leakage alert, and click **`Apply Max Safe Discount`**.
4. **Ambiguous Party Guardrail:** Click **`Ambiguous Party ("Gupta ji")`** to test interactive disambiguation between Indore and Dewas accounts.
5. **Async Buyer Voice Inbox:** Open **`Buyer Voice Inbox`** — inspect auto-evaluated `SAFE TO DISPATCH` vs `NEEDS OWNER REVIEW` orders, click **`Batch Approve All Safe Orders`**, and use **`Review & Fix in Voice Cockpit`** on the risky order.
6. **1-Click Tally Master Import:** Open **`Inventory & Trade Graph`**, click **`Import Sample Tally Master XML`**, and click **`Test Voice Bill on Imported Item`**.
7. **Voice-Taught Living Vernacular Trade Graph:** Dictate or click **`Teach Alias ("Lal dabba")`** (`"Lal dabba matlab Amul Butter hai"`), then immediately bill `"Balaji ko 3 lal dabba bhej do"`.
8. **Sales Return (Credit Note):** Click **`Sales Return (Credit Note)`** to restore stock, reduce udhaar, and generate a GST Credit Note PDF.
9. **Multi-Business Switching & Udhaar Recovery:** Switch or create workspaces from the top-left dropdown, test **`Udhaar Recovery`** tone-calibrated WhatsApp reminders (`Hinglish` | `हिंदी` | `English`), and inspect **`TallyPrime XML`** + **`GSTR-1 JSON/CSV`** in **`Invoices & Compliance`**.

---

## Social & Economic Impact

- **Regional Language Inclusion:** Handles both Hinglish (Latin) and Devanagari Hindi (`शर्मा जी को 10 पेटी पार्ले जी बिल कर दो`) equally without requiring English QWERTY fluency.
- **Evening Time Reclaimed:** Tracks clerical billing minutes saved live on the executive KPI bar (`4 mins` per automated invoice vs. manual Tally entry).
- **Informal-to-Formal Credit Identity:** Computes each buyer's **Verified Trade Score (0–100)** and on-time digital payment streak from real GST invoices and UPI settlements.

---

## Running Automated Tests

```bash
npx tsc src/lib/__tests__/engine.test.ts --rootDir src --outDir /tmp/mf-test --module commonjs --target es2020 --esModuleInterop --moduleResolution node --skipLibCheck --resolveJsonModule --downlevelIteration
node /tmp/mf-test/lib/__tests__/engine.test.js
```
