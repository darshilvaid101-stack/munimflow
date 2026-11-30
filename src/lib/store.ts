import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { tmpdir } from "os";
import { join, dirname } from "path";
import type {
  RootState,
  BusinessWorkspace,
  BusinessProfile,
  Party,
  SKU,
  PartyRateCard,
  Invoice,
  InvoiceLine,
  LedgerEntry,
  InboxVoiceOrder,
  IStoreAdapter,
} from "./types";

const STATE_FILE = join(tmpdir(), "munimflow-os-state.json");

function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function todayISO(): string {
  return new Date().toISOString();
}

function yesterdayStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

function yesterdayISO(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString();
}

function uid(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function seedParties(): Party[] {
  return [
    {
      id: "party-1",
      name: "Sharma Traders",
      aliases: ["sharma ji", "sharma", "sharma traders"],
      stateCode: "23",
      city: "Indore",
      gstin: "23AABCS1122K1Z9",
      phone: "+91 98260 11223",
      balance: 72000,
      creditLimit: 100000,
      paymentTermsDays: 15,
      oldestOverdueDays: 22,
      verifiedTradeScore: 82,
      digitalBillsCount: 14,
      onTimeStreak: 4,
    },
    {
      id: "party-2",
      name: "Balaji Provision",
      aliases: ["balaji", "balaji provision", "balaji stores"],
      stateCode: "23",
      city: "Indore",
      gstin: "23AABCB5544L1Z1",
      phone: "+91 98260 44556",
      balance: 18500,
      creditLimit: 50000,
      paymentTermsDays: 15,
      oldestOverdueDays: 6,
      verifiedTradeScore: 95,
      digitalBillsCount: 28,
      onTimeStreak: 12,
    },
    {
      id: "party-3",
      name: "Gupta Hardware (Indore)",
      aliases: ["gupta", "gupta ji", "gupta hardware", "indore gupta", "indore wale gupta"],
      stateCode: "23",
      city: "Indore",
      gstin: "23AABCG3344P1Z4",
      phone: "+91 98260 77889",
      balance: 12400,
      creditLimit: 40000,
      paymentTermsDays: 15,
      oldestOverdueDays: 4,
      verifiedTradeScore: 89,
      digitalBillsCount: 19,
      onTimeStreak: 7,
    },
    {
      id: "party-4",
      name: "Gupta Sanitary (Dewas)",
      aliases: ["gupta", "gupta ji", "gupta sanitary", "dewas gupta", "dewas wale gupta"],
      stateCode: "23",
      city: "Dewas",
      gstin: "23AABCG9988Q1Z7",
      phone: "+91 98261 22334",
      balance: 41000,
      creditLimit: 60000,
      paymentTermsDays: 15,
      oldestOverdueDays: 19,
      verifiedTradeScore: 74,
      digitalBillsCount: 9,
      onTimeStreak: 2,
    },
    {
      id: "party-5",
      name: "Mahalaxmi Mart (Surat)",
      aliases: ["mahalaxmi", "surat wale", "mahalaxmi mart"],
      stateCode: "24",
      city: "Surat",
      gstin: "24AABCM7766R1Z3",
      phone: "+91 98250 66778",
      balance: 25000,
      creditLimit: 150000,
      paymentTermsDays: 30,
      oldestOverdueDays: 18,
      verifiedTradeScore: 91,
      digitalBillsCount: 21,
      onTimeStreak: 9,
    },
  ];
}

function seedSKUs(): SKU[] {
  return [
    {
      id: "sku-1",
      name: "Fortune Oil 1L Peti",
      vernacularAliases: ["fortune", "fortune oil", "tel", "oil", "sunflower oil"],
      hsn: "1512",
      unit: "peti",
      costPrice: 1540,
      defaultRate: 1680,
      minMarginPct: 5,
      gstPct: 5,
      stock: 40,
      reorderLevel: 10,
    },
    {
      id: "sku-2",
      name: "Amul Butter 500g Dabba",
      vernacularAliases: ["amul", "amul butter", "butter", "makkhan"],
      hsn: "0405",
      unit: "dabba",
      costPrice: 258,
      defaultRate: 285,
      minMarginPct: 5,
      gstPct: 12,
      stock: 6,
      reorderLevel: 10,
    },
    {
      id: "sku-3",
      name: "Parle-G Gold 1kg Peti",
      vernacularAliases: ["parle", "parle g", "parle-g", "biscuit", "bada parle"],
      hsn: "1905",
      unit: "peti",
      costPrice: 1030,
      defaultRate: 1140,
      minMarginPct: 5,
      gstPct: 5,
      stock: 42,
      reorderLevel: 10,
    },
    {
      id: "sku-4",
      name: "Aashirvaad Atta 10kg Bora",
      vernacularAliases: ["aashirvaad", "atta", "aata", "ashirwad"],
      hsn: "1101",
      unit: "bora",
      costPrice: 375,
      defaultRate: 415,
      minMarginPct: 5,
      gstPct: 5,
      stock: 28,
      reorderLevel: 8,
    },
    {
      id: "sku-5",
      name: "Supreme PVC Pipe 2-inch",
      vernacularAliases: ["pipe", "2 inch pipe", "pvc pipe", "kala pipe"],
      hsn: "3917",
      unit: "bundle",
      costPrice: 1320,
      defaultRate: 1500,
      minMarginPct: 6,
      gstPct: 18,
      stock: 35,
      reorderLevel: 8,
    },
    {
      id: "sku-6",
      name: "Tata Salt 1kg Peti",
      vernacularAliases: ["tata salt", "namak", "salt"],
      hsn: "2501",
      unit: "peti",
      costPrice: 465,
      defaultRate: 520,
      minMarginPct: 5,
      gstPct: 0,
      stock: 50,
      reorderLevel: 12,
    },
  ];
}

function seedRateCards(): PartyRateCard[] {
  return [
    { partyId: "party-2", skuId: "sku-3", rate: 1120 },
    { partyId: "party-5", skuId: "sku-1", rate: 1650 },
  ];
}

function buildLine(
  sku: SKU,
  qty: number,
  unitPrice: number,
  discountPct: number,
  isInterState: boolean
): InvoiceLine {
  const effectivePrice = r2(unitPrice * (1 - discountPct / 100));
  const taxableValue = r2(qty * effectivePrice);
  const gstAmount = r2(taxableValue * sku.gstPct / 100);
  const cgst = isInterState ? 0 : r2(gstAmount / 2);
  const sgst = isInterState ? 0 : r2(gstAmount / 2);
  const igst = isInterState ? gstAmount : 0;
  const lineTotal = r2(taxableValue + cgst + sgst + igst);
  const lineProfit = r2((effectivePrice - sku.costPrice) * qty);
  const lineMarginPct =
    taxableValue > 0 ? r2((lineProfit / taxableValue) * 100) : 0;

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

function seedHistoricalInvoices(skus: SKU[]): {
  invoices: Invoice[];
  ledger: LedgerEntry[];
} {
  const l1 = buildLine(skus[0], 10, 1680, 0, false);
  const l2 = buildLine(skus[2], 5, 1140, 0, false);

  const inv1: Invoice = {
    id: "inv-seed-1",
    type: "TAX_INVOICE",
    invoiceNumber: "INV-001",
    date: todayStr(),
    partyId: "party-1",
    partyName: "Sharma Traders",
    partyGstin: "23AABCS1122K1Z9",
    partyStateCode: "23",
    lines: [l1, l2],
    totalTaxableValue: r2(l1.taxableValue + l2.taxableValue),
    totalCgst: r2(l1.cgst + l2.cgst),
    totalSgst: r2(l1.sgst + l2.sgst),
    totalIgst: 0,
    grandTotal: r2(l1.lineTotal + l2.lineTotal),
    grossProfit: r2(l1.lineProfit + l2.lineProfit),
    marginPct: r2(
      ((l1.lineProfit + l2.lineProfit) / (l1.taxableValue + l2.taxableValue)) * 100
    ),
    paymentMode: "CREDIT",
    status: "UNPAID",
    rawTranscript:
      "Sharma ji ko 10 peti Fortune oil aur 5 peti Parle-G bhej do, credit pe daalna",
    createdAt: todayISO(),
  };

  const l3 = buildLine(skus[0], 10, 1650, 0, true);
  const l4 = buildLine(skus[5], 8, 520, 0, true);

  const inv2: Invoice = {
    id: "inv-seed-2",
    type: "TAX_INVOICE",
    invoiceNumber: "INV-002",
    date: yesterdayStr(),
    partyId: "party-5",
    partyName: "Mahalaxmi Mart (Surat)",
    partyGstin: "24AABCM7766R1Z3",
    partyStateCode: "24",
    lines: [l3, l4],
    totalTaxableValue: r2(l3.taxableValue + l4.taxableValue),
    totalCgst: 0,
    totalSgst: 0,
    totalIgst: r2(l3.igst + l4.igst),
    grandTotal: r2(l3.lineTotal + l4.lineTotal),
    grossProfit: r2(l3.lineProfit + l4.lineProfit),
    marginPct: r2(
      ((l3.lineProfit + l4.lineProfit) / (l3.taxableValue + l4.taxableValue)) * 100
    ),
    paymentMode: "CREDIT",
    status: "UNPAID",
    rawTranscript:
      "Agarwal ji 10 peti Fortune oil aur 8 peti Tata salt bhej do Surat, IGST bill banana",
    createdAt: yesterdayISO(),
  };

  const ledger: LedgerEntry[] = [
    {
      id: "ledger-seed-1",
      type: "INVOICE",
      partyId: "party-1",
      partyName: "Sharma Traders",
      invoiceId: "inv-seed-1",
      amount: inv1.grandTotal,
      balanceAfter: 72000,
      note: `Tax Invoice ${inv1.invoiceNumber} raised`,
      createdAt: todayISO(),
    },
    {
      id: "ledger-seed-2",
      type: "INVOICE",
      partyId: "party-5",
      partyName: "Mahalaxmi Mart (Surat)",
      invoiceId: "inv-seed-2",
      amount: inv2.grandTotal,
      balanceAfter: 25000,
      note: `Tax Invoice ${inv2.invoiceNumber} raised (Inter-state IGST)`,
      createdAt: yesterdayISO(),
    },
  ];

  return { invoices: [inv1, inv2], ledger };
}

function seedInbox(): InboxVoiceOrder[] {
  return [
    {
      id: "inbox-1",
      partyId: "party-2",
      partyName: "Balaji Provision",
      transcript:
        "Bhaiya 8 peti Parle-G aur 4 bora Aashirvaad atta bhej dena sham tak, purana rate rakhna.",
      status: "PENDING",
      receivedAt: todayISO(),
    },
    {
      id: "inbox-2",
      partyId: "party-5",
      partyName: "Mahalaxmi Mart (Surat)",
      transcript:
        "Agarwal ji 12 peti Fortune oil aur 10 peti Tata salt bhej do, IGST pakka bill banana.",
      status: "PENDING",
      receivedAt: todayISO(),
    },
    {
      id: "inbox-3",
      partyId: "party-4",
      partyName: "Gupta Sanitary (Dewas)",
      transcript:
        "15 bundle 2 inch pipe aur 8 dabba Amul butter urgent bhej do, 10 percent discount kar dena.",
      status: "PENDING",
      receivedAt: todayISO(),
    },
  ];
}

function createFmcgBusiness(): BusinessWorkspace {
  const skus = seedSKUs();
  const { invoices, ledger } = seedHistoricalInvoices(skus);

  return {
    profile: {
      id: "biz-agarwal",
      name: "Agarwal Agencies",
      city: "Indore",
      gstin: "23AABCA4521M1Z2",
      stateCode: "23",
      upiVpa: "agarwalagencies@upi",
      defaultMinMarginPct: 5,
      isDemo: true,
    },
    parties: seedParties(),
    skus,
    rateCards: seedRateCards(),
    learnedMemories: [],
    invoices,
    ledger,
    inboxOrders: seedInbox(),
    invoiceCounter: 2,
    minutesReclaimed: 8,
  };
}

function createHardwareBusiness(): BusinessWorkspace {
  return {
    profile: {
      id: `biz-hw-${uid()}`,
      name: "Indore Hardware Hub",
      city: "Indore",
      gstin: "23AABCH5566N1Z8",
      stateCode: "23",
      upiVpa: "indorehwhub@upi",
      defaultMinMarginPct: 6,
      isDemo: false,
    },
    parties: [
      {
        id: "party-hw-1",
        name: "Rajesh Cement Depot",
        aliases: ["rajesh", "rajesh cement", "cement depot"],
        stateCode: "23",
        city: "Indore",
        gstin: "23AABCR1234M1Z5",
        phone: "+91 98260 55667",
        balance: 35000,
        creditLimit: 80000,
        paymentTermsDays: 15,
        oldestOverdueDays: 10,
        verifiedTradeScore: 78,
        digitalBillsCount: 6,
        onTimeStreak: 3,
      },
    ],
    skus: [
      {
        id: "sku-hw-1",
        name: "Birla A1 Cement 50kg Bag",
        vernacularAliases: ["birla", "cement", "birla cement", "a1 cement"],
        hsn: "2523",
        unit: "bag",
        costPrice: 340,
        defaultRate: 390,
        minMarginPct: 6,
        gstPct: 28,
        stock: 120,
        reorderLevel: 30,
      },
      {
        id: "sku-hw-2",
        name: "Kamdhenu TMT Bar 12mm Bundle",
        vernacularAliases: ["sariya", "tmt", "kamdhenu", "12mm bar", "rod"],
        hsn: "7214",
        unit: "bundle",
        costPrice: 4800,
        defaultRate: 5400,
        minMarginPct: 6,
        gstPct: 18,
        stock: 25,
        reorderLevel: 5,
      },
    ],
    rateCards: [],
    learnedMemories: [],
    invoices: [],
    ledger: [],
    inboxOrders: [],
    invoiceCounter: 0,
    minutesReclaimed: 0,
  };
}

function createEmptyBusiness(
  name: string,
  partial?: Partial<BusinessProfile>
): BusinessWorkspace {
  return {
    profile: {
      id: `biz-${uid()}`,
      name,
      city: partial?.city || "",
      gstin: partial?.gstin || "",
      stateCode: partial?.stateCode || "23",
      upiVpa: partial?.upiVpa || "",
      defaultMinMarginPct: partial?.defaultMinMarginPct || 5,
      isDemo: false,
    },
    parties: [],
    skus: [],
    rateCards: [],
    learnedMemories: [],
    invoices: [],
    ledger: [],
    inboxOrders: [],
    invoiceCounter: 0,
    minutesReclaimed: 0,
  };
}

export function createBusiness(
  template: "fmcg" | "hardware" | "empty",
  name?: string,
  partial?: Partial<BusinessProfile>
): BusinessWorkspace {
  if (template === "fmcg") return createFmcgBusiness();
  if (template === "hardware") return createHardwareBusiness();
  return createEmptyBusiness(name || "New Business", partial);
}

function createDefaultRoot(): RootState {
  const biz = createFmcgBusiness();
  return {
    businesses: { [biz.profile.id]: biz },
    activeBusinessId: biz.profile.id,
  };
}

const g = globalThis as unknown as { __munimflowStore?: IStoreAdapter };

class FileStoreAdapter implements IStoreAdapter {
  private root: RootState;

  constructor() {
    this.root = this.load();
  }

  private load(): RootState {
    try {
      const raw = readFileSync(STATE_FILE, "utf-8");
      return JSON.parse(raw) as RootState;
    } catch {
      const r = createDefaultRoot();
      this.persist(r);
      return r;
    }
  }

  private persist(state?: RootState): void {
    try {
      mkdirSync(dirname(STATE_FILE), { recursive: true });
      writeFileSync(STATE_FILE, JSON.stringify(state || this.root), "utf-8");
    } catch {
      /* in-memory fallback */
    }
  }

  getRoot(): RootState {
    return this.root;
  }

  setRoot(state: RootState): void {
    this.root = state;
    this.persist();
  }

  getActiveBusiness(): BusinessWorkspace {
    return this.root.businesses[this.root.activeBusinessId];
  }

  updateActiveBusiness(biz: BusinessWorkspace): void {
    this.root.businesses[this.root.activeBusinessId] = biz;
    this.persist();
  }

  switchBusiness(id: string): void {
    if (!this.root.businesses[id]) throw new Error(`Business ${id} not found`);
    this.root.activeBusinessId = id;
    this.persist();
  }

  resetStore(): void {
    this.root = createDefaultRoot();
    this.persist();
  }
}

function getStore(): IStoreAdapter {
  if (!g.__munimflowStore) {
    g.__munimflowStore = new FileStoreAdapter();
  }
  return g.__munimflowStore;
}

export const store = getStore();
