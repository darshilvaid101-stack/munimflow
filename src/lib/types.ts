export interface BusinessProfile {
  id: string;
  name: string;
  city: string;
  gstin: string;
  stateCode: string;
  upiVpa: string;
  defaultMinMarginPct: number;
  isDemo: boolean;
}

export interface Party {
  id: string;
  name: string;
  aliases: string[];
  gstin: string;
  stateCode: string;
  city: string;
  phone: string;
  balance: number;
  creditLimit: number;
  paymentTermsDays: number;
  oldestOverdueDays: number;
  verifiedTradeScore: number;
  digitalBillsCount: number;
  onTimeStreak: number;
}

export interface SKU {
  id: string;
  name: string;
  vernacularAliases: string[];
  hsn: string;
  unit: string;
  costPrice: number;
  defaultRate: number;
  minMarginPct: number;
  gstPct: number;
  stock: number;
  reorderLevel: number;
}

export interface PartyRateCard {
  partyId: string;
  skuId: string;
  rate: number;
}

export interface LearnedMemoryEntry {
  id: string;
  kind: "ALIAS" | "RATE";
  spokenPhrase: string;
  targetType: string;
  targetId: string;
  targetName: string;
  value: string | number;
  learnedAt: string;
}

export interface InvoiceLine {
  skuId: string;
  skuName: string;
  hsn: string;
  qty: number;
  unit: string;
  unitPrice: number;
  discountPct: number;
  taxableValue: number;
  gstPct: number;
  cgst: number;
  sgst: number;
  igst: number;
  lineTotal: number;
  costPrice: number;
  lineProfit: number;
  lineMarginPct: number;
}

export type InvoiceType = "TAX_INVOICE" | "CREDIT_NOTE";
export type PaymentMode = "CREDIT" | "COD" | "UPI" | "CASH";
export type InvoiceStatus = "UNPAID" | "PAID" | "COD" | "CREDITED";

export interface Invoice {
  id: string;
  type: InvoiceType;
  invoiceNumber: string;
  date: string;
  partyId: string;
  partyName: string;
  partyGstin: string;
  partyStateCode: string;
  lines: InvoiceLine[];
  totalTaxableValue: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  grandTotal: number;
  grossProfit: number;
  marginPct: number;
  paymentMode: PaymentMode;
  status: InvoiceStatus;
  rawTranscript: string;
  createdAt: string;
}

export type LedgerEntryType = "INVOICE" | "PAYMENT" | "CREDIT_NOTE" | "REMINDER";

export interface LedgerEntry {
  id: string;
  type: LedgerEntryType;
  partyId: string;
  partyName: string;
  invoiceId?: string;
  amount: number;
  balanceAfter: number;
  note: string;
  createdAt: string;
}

export type InboxStatus = "PENDING" | "PROCESSED" | "REJECTED";

export interface InboxVoiceOrder {
  id: string;
  partyId: string;
  partyName: string;
  transcript: string;
  status: InboxStatus;
  receivedAt: string;
}

export interface DraftLine {
  skuId: string;
  qty: number;
  unitPrice: number;
  discountPct: number;
}

export interface DraftInvoice {
  type: InvoiceType;
  partyId: string;
  lines: DraftLine[];
  paymentMode: PaymentMode;
  rawTranscript: string;
}

export interface StockWarning {
  skuId: string;
  skuName: string;
  requested: number;
  available: number;
}

export interface CreditWarning {
  partyId: string;
  partyName: string;
  currentBalance: number;
  projectedBalance: number;
  creditLimit: number;
  overduedays: number;
}

export interface MarginWarning {
  skuId: string;
  skuName: string;
  effectiveUnitPrice: number;
  costPrice: number;
  minMarginPct: number;
  actualMarginPct: number;
  maxSafeDiscountPct: number;
  leakagePerUnit: number;
  belowCost: boolean;
}

export interface DraftEvaluation {
  invoice: Omit<Invoice, "id" | "invoiceNumber" | "createdAt">;
  stockWarnings: StockWarning[];
  creditWarning: CreditWarning | null;
  marginWarnings: MarginWarning[];
}

export interface BusinessWorkspace {
  profile: BusinessProfile;
  parties: Party[];
  skus: SKU[];
  rateCards: PartyRateCard[];
  learnedMemories: LearnedMemoryEntry[];
  invoices: Invoice[];
  ledger: LedgerEntry[];
  inboxOrders: InboxVoiceOrder[];
  invoiceCounter: number;
  minutesReclaimed: number;
}

export interface RootState {
  businesses: Record<string, BusinessWorkspace>;
  activeBusinessId: string;
}

export interface KPIs {
  todaySales: number;
  pendingUdhaar: number;
  todayGrossProfit: number;
  minutesReclaimed: number;
  llmKeyConfigured: boolean;
  totalParties: number;
  totalSkus: number;
  lowStockCount: number;
  pendingInbox: number;
}

export type VoiceIntent =
  | "COMPOUND_ORDER"
  | "CREATE_INVOICE"
  | "CREDIT_NOTE"
  | "TEACH_MEMORY"
  | "CREATE_ENTITY"
  | "UDHAAR_RECOVERY"
  | "BATCH_INBOX_APPROVE"
  | "REFINE_DRAFT"
  | "CONFIRM_DRAFT"
  | "CANCEL_DRAFT"
  | "BI_QUERY";

export type ParseStatus = "OK" | "NEEDS_CLARIFICATION" | "LOW_CONFIDENCE";
export type EngineMode = "local" | "llm";

export interface SelfCorrection {
  from: string;
  to: string;
}

export interface DisambiguationOption {
  id: string;
  name: string;
  detail: string;
  score: number;
}

export interface ParsedOrderLine {
  skuId: string;
  skuName: string;
  qty: number;
  unit: string;
  unitPrice: number;
  discountPct: number;
}

export interface VoiceParseResult {
  status: ParseStatus;
  intent: VoiceIntent;
  engineMode: EngineMode;
  partyId?: string;
  partyName?: string;
  lines?: ParsedOrderLine[];
  paymentMode?: PaymentMode;
  inlinePayment?: { amount: number; mode: PaymentMode };
  draft?: DraftEvaluation;
  selfCorrections: SelfCorrection[];
  disambiguationOptions?: DisambiguationOption[];
  clarificationMessage?: string;
  teachMemory?: {
    kind: "ALIAS" | "RATE";
    phrase: string;
    targetName: string;
    value: string | number;
  };
  createEntity?: {
    entityType: "PARTY" | "SKU";
    data: Record<string, unknown>;
  };
  recoveryFilter?: {
    minOverdueDays: number;
    tone: "Polite" | "Firm" | "Urgent";
    targets?: Array<{ partyId: string; partyName: string; balance: number; overdueDays: number }>;
  };
  biAnswer?: string;
  batchApproveIds?: string[];
  responseText: { hinglish: string; hindi: string; english: string };
  normalizedInput: string;
  rawInput: string;
}

export type ConfirmActionType =
  | "COMMIT_INVOICE"
  | "COMMIT_CREDIT_NOTE"
  | "COMMIT_PAYMENT"
  | "COMMIT_TEACH_MEMORY"
  | "COMMIT_CREATE_ENTITY"
  | "COMMIT_BULK_REMINDER"
  | "COMMIT_BATCH_APPROVE";

export interface ConfirmAction {
  type: ConfirmActionType;
  draftInvoice?: DraftInvoice;
  teachMemory?: {
    kind: "ALIAS" | "RATE";
    spokenPhrase: string;
    targetType: string;
    targetId: string;
    targetName: string;
    value: string | number;
  };
  createEntity?: {
    entityType: "PARTY" | "SKU";
    data: Record<string, unknown>;
  };
  recoveryFilter?: { minOverdueDays: number; tone: string; partyIds?: string[] };
  batchOrderIds?: string[];
  payment?: { partyId: string; amount: number; mode: PaymentMode; invoiceId?: string };
}

export interface IStoreAdapter {
  getRoot(): RootState;
  setRoot(state: RootState): void;
  getActiveBusiness(): BusinessWorkspace;
  updateActiveBusiness(biz: BusinessWorkspace): void;
  switchBusiness(id: string): void;
  resetStore(): void;
}
