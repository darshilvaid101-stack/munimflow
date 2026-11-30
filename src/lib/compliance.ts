import type { BusinessWorkspace, Party, SKU } from "./types";
import { r2 } from "./finance";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function generateTallyXml(biz: BusinessWorkspace): string {
  const { profile, invoices } = biz;
  const vouchers = invoices.map((inv) => {
    const isCreditNote = inv.type === "CREDIT_NOTE";
    const voucherType = isCreditNote ? "Credit Note" : "Sales";
    const dateParts = inv.date.split("-");
    const tallyDate = `${dateParts[0]}${dateParts[1]}${dateParts[2]}`;

    const ledgerEntries: string[] = [];

    ledgerEntries.push(`
        <ALLLEDGERENTRIES.LIST>
          <LEDGERNAME>${esc(inv.partyName)}</LEDGERNAME>
          <ISDEEMEDPOSITIVE>${isCreditNote ? "No" : "Yes"}</ISDEEMEDPOSITIVE>
          <AMOUNT>${isCreditNote ? "" : "-"}${inv.grandTotal}</AMOUNT>
        </ALLLEDGERENTRIES.LIST>`);

    ledgerEntries.push(`
        <ALLLEDGERENTRIES.LIST>
          <LEDGERNAME>Sales Account</LEDGERNAME>
          <ISDEEMEDPOSITIVE>${isCreditNote ? "Yes" : "No"}</ISDEEMEDPOSITIVE>
          <AMOUNT>${isCreditNote ? "-" : ""}${inv.totalTaxableValue}</AMOUNT>
        </ALLLEDGERENTRIES.LIST>`);

    if (inv.totalCgst > 0) {
      ledgerEntries.push(`
        <ALLLEDGERENTRIES.LIST>
          <LEDGERNAME>CGST Output</LEDGERNAME>
          <ISDEEMEDPOSITIVE>${isCreditNote ? "Yes" : "No"}</ISDEEMEDPOSITIVE>
          <AMOUNT>${isCreditNote ? "-" : ""}${inv.totalCgst}</AMOUNT>
        </ALLLEDGERENTRIES.LIST>`);
    }

    if (inv.totalSgst > 0) {
      ledgerEntries.push(`
        <ALLLEDGERENTRIES.LIST>
          <LEDGERNAME>SGST Output</LEDGERNAME>
          <ISDEEMEDPOSITIVE>${isCreditNote ? "Yes" : "No"}</ISDEEMEDPOSITIVE>
          <AMOUNT>${isCreditNote ? "-" : ""}${inv.totalSgst}</AMOUNT>
        </ALLLEDGERENTRIES.LIST>`);
    }

    if (inv.totalIgst > 0) {
      ledgerEntries.push(`
        <ALLLEDGERENTRIES.LIST>
          <LEDGERNAME>IGST Output</LEDGERNAME>
          <ISDEEMEDPOSITIVE>${isCreditNote ? "Yes" : "No"}</ISDEEMEDPOSITIVE>
          <AMOUNT>${isCreditNote ? "-" : ""}${inv.totalIgst}</AMOUNT>
        </ALLLEDGERENTRIES.LIST>`);
    }

    const inventoryEntries = inv.lines
      .map(
        (l) => `
        <ALLINVENTORYENTRIES.LIST>
          <STOCKITEMNAME>${esc(l.skuName)}</STOCKITEMNAME>
          <ISDEEMEDPOSITIVE>${isCreditNote ? "Yes" : "No"}</ISDEEMEDPOSITIVE>
          <RATE>${l.unitPrice}/${l.unit}</RATE>
          <AMOUNT>${isCreditNote ? "-" : ""}${l.taxableValue}</AMOUNT>
          <ACTUALQTY>${l.qty} ${l.unit}</ACTUALQTY>
        </ALLINVENTORYENTRIES.LIST>`
      )
      .join("");

    return `
      <TALLYMESSAGE xmlns:UDF="TallyUDF">
        <VOUCHER VCHTYPE="${voucherType}" ACTION="Create">
          <DATE>${tallyDate}</DATE>
          <VOUCHERTYPENAME>${voucherType}</VOUCHERTYPENAME>
          <VOUCHERNUMBER>${esc(inv.invoiceNumber)}</VOUCHERNUMBER>
          <PARTYLEDGERNAME>${esc(inv.partyName)}</PARTYLEDGERNAME>
          <PERSISTEDVIEW>Invoice Voucher View</PERSISTEDVIEW>
          <PARTYGSTIN>${inv.partyGstin}</PARTYGSTIN>
          <GSTIN>${profile.gstin}</GSTIN>
          <PLACEOFSUPPLY>${inv.partyStateCode}</PLACEOFSUPPLY>${ledgerEntries.join("")}${inventoryEntries}
        </VOUCHER>
      </TALLYMESSAGE>`;
  });

  const paymentVouchers = biz.ledger
    .filter((e) => e.type === "PAYMENT")
    .map((e) => {
      const d = e.createdAt.slice(0, 10).replace(/-/g, "");
      return `
      <TALLYMESSAGE xmlns:UDF="TallyUDF">
        <VOUCHER VCHTYPE="Receipt" ACTION="Create">
          <DATE>${d}</DATE>
          <VOUCHERTYPENAME>Receipt</VOUCHERTYPENAME>
          <PARTYLEDGERNAME>${esc(e.partyName)}</PARTYLEDGERNAME>
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>${esc(e.partyName)}</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <AMOUNT>${e.amount}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Bank Account</LEDGERNAME>
            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
            <AMOUNT>-${e.amount}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
        </VOUCHER>
      </TALLYMESSAGE>`;
    });

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>All Masters and Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${esc(profile.name)}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>${vouchers.join("")}${paymentVouchers.join("")}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

interface Gstr1B2bItem {
  num: number;
  itm_det: {
    rt: number;
    txval: number;
    camt: number;
    samt: number;
    iamt: number;
  };
}

interface Gstr1B2bInvoice {
  inum: string;
  idt: string;
  val: number;
  pos: string;
  rchrg: string;
  inv_typ: string;
  itms: Gstr1B2bItem[];
}

interface Gstr1B2bEntry {
  ctin: string;
  inv: Gstr1B2bInvoice[];
}

export function generateGstr1Json(biz: BusinessWorkspace): object {
  const fp = (() => {
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    return `${mm}${yyyy}`;
  })();

  const taxInvoices = biz.invoices.filter((i) => i.type === "TAX_INVOICE");
  const byBuyer = new Map<string, typeof taxInvoices>();
  for (const inv of taxInvoices) {
    const list = byBuyer.get(inv.partyGstin) || [];
    list.push(inv);
    byBuyer.set(inv.partyGstin, list);
  }

  const b2b: Gstr1B2bEntry[] = [];
  for (const [ctin, invs] of Array.from(byBuyer.entries())) {
    const mapped: Gstr1B2bInvoice[] = invs.map((inv) => {
      const rateGroups = new Map<
        number,
        { txval: number; camt: number; samt: number; iamt: number }
      >();
      for (const l of inv.lines) {
        const existing = rateGroups.get(l.gstPct) || {
          txval: 0,
          camt: 0,
          samt: 0,
          iamt: 0,
        };
        existing.txval = r2(existing.txval + l.taxableValue);
        existing.camt = r2(existing.camt + l.cgst);
        existing.samt = r2(existing.samt + l.sgst);
        existing.iamt = r2(existing.iamt + l.igst);
        rateGroups.set(l.gstPct, existing);
      }

      const itms: Gstr1B2bItem[] = [];
      let idx = 1;
      for (const [rt, det] of Array.from(rateGroups.entries())) {
        itms.push({ num: idx++, itm_det: { rt, ...det } });
      }

      const [y, m, d] = inv.date.split("-");
      return {
        inum: inv.invoiceNumber,
        idt: `${d}-${m}-${y}`,
        val: inv.grandTotal,
        pos: inv.partyStateCode,
        rchrg: "N",
        inv_typ: "R",
        itms,
      };
    });
    b2b.push({ ctin, inv: mapped });
  }

  return { gstin: biz.profile.gstin, fp, b2b };
}

export function generateGstr1Csv(biz: BusinessWorkspace): string {
  const headers = [
    "GSTIN of Buyer",
    "Invoice Number",
    "Invoice Date",
    "Invoice Value",
    "Place of Supply",
    "Reverse Charge",
    "Invoice Type",
    "HSN",
    "Rate",
    "Taxable Value",
    "CGST",
    "SGST",
    "IGST",
  ];

  const rows: string[][] = [];
  const taxInvoices = biz.invoices.filter((i) => i.type === "TAX_INVOICE");

  for (const inv of taxInvoices) {
    const [y, m, d] = inv.date.split("-");
    const displayDate = `${d}-${m}-${y}`;

    for (const l of inv.lines) {
      rows.push([
        inv.partyGstin,
        inv.invoiceNumber,
        displayDate,
        String(inv.grandTotal),
        inv.partyStateCode,
        "N",
        "Regular",
        l.hsn,
        String(l.gstPct),
        String(l.taxableValue),
        String(l.cgst),
        String(l.sgst),
        String(l.igst),
      ]);
    }
  }

  const csvEscape = (v: string) =>
    v.includes(",") || v.includes('"') ? `"${v.replace(/"/g, '""')}"` : v;
  return [
    headers.map(csvEscape).join(","),
    ...rows.map((r) => r.map(csvEscape).join(",")),
  ].join("\n");
}

function extractTag(xml: string, tag: string): string {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i");
  const m = xml.match(re);
  return m ? m[1].trim() : "";
}

function extractAllBlocks(xml: string, tag: string): string[] {
  const re = new RegExp(`<${tag}[^>]*>[\\s\\S]*?</${tag}>`, "gi");
  return xml.match(re) || [];
}

function autoAliases(name: string): string[] {
  const lower = name.toLowerCase();
  const aliases = [lower];
  const words = lower.split(/[\s\-()]+/).filter(Boolean);
  if (words.length > 1) {
    aliases.push(words[0]);
    aliases.push(words.slice(0, 2).join(" "));
  }
  return [...new Set(aliases)];
}

export function parseTallyMasterXml(xmlString: string): {
  parties: Omit<Party, "id">[];
  skus: Omit<SKU, "id">[];
} {
  const parties: Omit<Party, "id">[] = [];
  const skus: Omit<SKU, "id">[] = [];

  const ledgerBlocks = extractAllBlocks(xmlString, "LEDGER");
  for (const block of ledgerBlocks) {
    const name = extractTag(block, "NAME") || extractTag(block, "LEDGERNAME");
    const parent = extractTag(block, "PARENT");
    if (!parent.toLowerCase().includes("sundry debtor")) continue;
    const gstin = extractTag(block, "PARTYGSTIN") || extractTag(block, "GSTIN") || "";
    const stateCode = gstin.slice(0, 2) || "23";
    const creditLimit = parseFloat(extractTag(block, "CREDITLIMIT") || "0") || 50000;

    parties.push({
      name,
      aliases: autoAliases(name),
      gstin,
      stateCode,
      city: "",
      phone: "",
      balance: 0,
      creditLimit,
      paymentTermsDays: 15,
      oldestOverdueDays: 0,
      verifiedTradeScore: 50,
      digitalBillsCount: 0,
      onTimeStreak: 0,
    });
  }

  const stockBlocks = extractAllBlocks(xmlString, "STOCKITEM");
  for (const block of stockBlocks) {
    const name = extractTag(block, "NAME") || extractTag(block, "STOCKITEMNAME") || "";
    const hsn = extractTag(block, "HSNCODE") || extractTag(block, "HSN") || "";
    const rateStr = extractTag(block, "SELLINGRATE") || extractTag(block, "RATE") || "0";
    const rate = parseFloat(rateStr.replace(/[^\d.]/g, "")) || 0;
    const costStr = extractTag(block, "COSTPRICE") || extractTag(block, "BUYINGRATE") || "0";
    const costPrice = parseFloat(costStr.replace(/[^\d.]/g, "")) || r2(rate * 0.9);
    const stockStr =
      extractTag(block, "OPENINGBALANCE") || extractTag(block, "CLOSINGBALANCE") || "0";
    const stock = parseFloat(stockStr.replace(/[^\d.]/g, "")) || 0;
    const gstStr = extractTag(block, "GSTRATE") || extractTag(block, "TAXRATE") || "0";
    const gstPct = parseFloat(gstStr) || 0;
    const unit = extractTag(block, "BASEUNITS") || extractTag(block, "UNIT") || "pcs";

    skus.push({
      name,
      vernacularAliases: autoAliases(name),
      hsn,
      unit: unit.toLowerCase(),
      costPrice,
      defaultRate: rate,
      minMarginPct: 5,
      gstPct,
      stock,
      reorderLevel: Math.max(1, Math.round(stock * 0.2)),
    });
  }

  return { parties, skus };
}

export const SAMPLE_TALLY_MASTER_XML = `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <BODY>
    <TALLYMESSAGE>
      <LEDGER NAME="Patel Wholesale">
        <NAME>Patel Wholesale</NAME>
        <PARENT>Sundry Debtors</PARENT>
        <PARTYGSTIN>23AABCP1234N1Z5</PARTYGSTIN>
        <CREDITLIMIT>80000</CREDITLIMIT>
      </LEDGER>
      <STOCKITEM NAME="Surf Excel 1kg Peti">
        <NAME>Surf Excel 1kg Peti</NAME>
        <HSNCODE>3402</HSNCODE>
        <BASEUNITS>peti</BASEUNITS>
        <SELLINGRATE>620</SELLINGRATE>
        <COSTPRICE>540</COSTPRICE>
        <GSTRATE>18</GSTRATE>
        <OPENINGBALANCE>30</OPENINGBALANCE>
      </STOCKITEM>
    </TALLYMESSAGE>
  </BODY>
</ENVELOPE>`;
