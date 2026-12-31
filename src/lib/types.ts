export type UserRole = "admin" | "accountant" | "employee";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  banned?: boolean | null;
}

export const VOUCHER_TYPES = [
  "Purchase",
  "Sales",
  "Journal",
  "Credit Note",
  "Debit Note",
  "Payment",
  "Receipt",
  "Contra",
  "Delivery Note",
  "Receipt Note",
  "Purchase Order",
  "Sales Order",
] as const;

export type VoucherType = (typeof VOUCHER_TYPES)[number];

export const GST_REGISTRATION_TYPES = [
  "Regular",
  "Unregistered",
  "Composition",
  "Consumer",
  "Overseas",
] as const;

export interface BillTable {
  title?: string | null;
  headers: string[];
  rows: string[][];
}

export interface UniversalBillData {
  tables?: BillTable[];
  notes?: string[];
  // Legacy fallback fields if older records exist
  provider?: { name?: string | null; shortCode?: string | null };
  customer?: { name?: string | null; consumerNumber?: string | null };
}

export interface BankDetail {
  accountHolderName?: string | null;
  bankName: string;
  accountNumber: string;
  ifscCode?: string | null;
  branch?: string | null;
}

export interface VoucherItem {
  name: string;
  hsnSac?: string | null;
  typeOfSupply?: "Goods" | "Services" | string;
  quantity?: string | null;
  unit?: string | null;
  rate?: string | null;
  discountPercent?: string | null;
  taxableAmount: string | number;
  gstRatePercent?: string | null;
  accountingLedgerName: string;
  costCentre?: string | null;
}

export interface LedgerEntry {
  ledgerName: string;
  amount: string | number;
  costCentre?: string | null;
  hsnSac?: string | null;
  gstRatePercent?: string | null;
}

export interface DispatchDetails {
  buyerOrderNo?: string | null;
  buyerOrderDate?: string | null;
  dispatchDocNo?: string | null;
  dispatchedThrough?: string | null;
  destination?: string | null;
  deliveryNoteNo?: string | null;
  vehicleNo?: string | null;
  consigneeName?: string | null;
  consigneeGstin?: string | null;
  consigneeAddress?: string | null;
  consigneeState?: string | null;
  shippingBillNo?: string | null;
  shippingBillDate?: string | null;
  portCode?: string | null;
}

export interface EInvoiceDetails {
  irn?: string | null;
  ackNo?: string | null;
  ackDate?: string | null;
}

export interface EWayBillDetails {
  number: string;
  date?: string | null;
  distanceKm?: number | null;
  transporterName?: string | null;
  transporterId?: string | null;
  vehicleNo?: string | null;
}

export interface ServerCompany {
  id: string;
  name: string;
  gstin?: string | null;
  pan?: string | null;
  gstRegistrationType?: string | null;
  state?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  creditPeriod?: string | null;
  bankDetails?: BankDetail[];
  tallyLedgerName?: string | null;
  isActive?: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface ServerInvoice {
  id: string;
  companyId?: string | null;
  voucherType?: string | null;
  invoiceNo?: string | null;
  invoiceDate?: string | null;
  dueDate?: string | null;
  paymentTerms?: string | null;
  billMonth?: string | null;
  placeOfSupply?: string | null;
  isOptional?: boolean;
  reverseCharge?: boolean;
  totalAmount?: string | number | null;
  items?: VoucherItem[];
  ledgerEntries?: LedgerEntry[];
  dispatch?: DispatchDetails | null;
  eInvoice?: EInvoiceDetails | null;
  eWayBill?: EWayBillDetails | null;
  narration?: string | null;
  data?: UniversalBillData | null;
  // Legacy fallback
  billData?: UniversalBillData | null;
  tallyPayload?: Record<string, unknown> | null;
  syncStatus?: "draft" | "synced" | "failed" | string | null;
  tallyVoucherGuid?: string | null;
  syncError?: string | null;
  fileKey?: string | null;
  uploadedBy?: string | null;
  isAccepted?: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
  company?: {
    name?: string | null;
    gstin?: string | null;
    tallyLedgerName?: string | null;
  } | null;
}

export interface ExtractedBillItem {
  voucherType?: string;
  billType?: string;
  pages: number[];
  duplicate: { invoiceNo?: string | null } | null;
  matches?: {
    company?: ServerCompany | null;
  };
  warnings?: string[];
  verification?: {
    valid?: boolean;
    errors?: string[];
    warnings?: string[];
  };
  data: Record<string, any>;
  includeInCommit: boolean;
}

export interface ExtractBatchResponse {
  draftToken: string;
  totalPages: number;
  nonBillPages: number[];
  warnings: string[];
  bills: ExtractedBillItem[];
}

export const INDIAN_STATES: string[] = [
  "Andaman & Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra & Nagar Haveli and Daman & Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu & Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Other Territory",
];

export function formatRupeesFromValue(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "-";
  const str = String(value).replace(/,/g, "").trim();
  const num = Number(str);
  if (Number.isNaN(num)) return String(value);
  return `₹${num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function paiseToRupeesString(paise: number | null | undefined): string {
  if (paise === null || paise === undefined || Number.isNaN(paise)) return "";
  const sign = paise < 0 ? "-" : "";
  const abs = Math.abs(Math.round(paise));
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export function rupeesStringToPaise(raw: string): number | null {
  const cleaned = raw.replace(/[₹,\s]/g, "").trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return Math.round(num * 100);
}

export function sumLedgerRupeesToPaise(entries: Array<{ amountRupees: string }>): number {
  return entries.reduce((sum, entry) => sum + (rupeesStringToPaise(entry.amountRupees) ?? 0), 0);
}

export function formatDateDisplay(iso: string | null | undefined): string {
  if (!iso) return "-";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return iso;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function monthKeyForInvoice(inv: ServerInvoice): string {
  for (const raw of [inv.billMonth, inv.invoiceDate, inv.createdAt]) {
    if (!raw) continue;
    const m = /^(\d{4})-(\d{2})/.exec(raw.trim());
    if (m) return `${m[1]}-${m[2]}`;
  }
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function monthDisplayLabel(key: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(key);
  if (!m) return key;
  const idx = Number(m[2]) - 1;
  if (idx < 0 || idx > 11) return key;
  return `${MONTH_NAMES[idx]} ${m[1]}`;
}

export interface EditableLedgerLine {
  ledgerName: string;
  amountRupees: string;
  costCentre: string;
  hsnSac: string;
  gstRatePercent: string;
}

export interface EnvelopeEdits {
  companyName: string;
  gstin: string;
  pan: string;
  gstRegistrationType: string;
  state: string;
  address: string;
  phone: string;
  email: string;
  creditPeriod: string;
  tallyLedgerName: string;
  voucherType: string;
  invoiceNo: string;
  billMonth: string;
  invoiceDate: string;
  dueDate: string;
  paymentTerms: string;
  placeOfSupply: string;
  isOptional: boolean;
  reverseCharge: boolean;
  amountRupees: string;
  narration: string;
  ledgerEntries: EditableLedgerLine[];
}

/**
 * Matches `lipl-automata-testing` `universalInvoiceSchema`:
 * - Keeps `invoice.data` untouched as extracted.
 * - Preserves all required nullable keys as explicit `null`.
 * - Sends `ledgerEntries` in integer paise (must sum to `totalAmount`).
 */
export function applyEnvelopeEdits(
  data: Record<string, any>,
  edits: EnvelopeEdits
): Record<string, any> {
  const copy = JSON.parse(JSON.stringify(data || {}));
  copy.company = copy.company || {};
  copy.invoice = copy.invoice || {};

  const nullable = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);

  copy.company.name = edits.companyName.trim();
  copy.company.gstin = nullable(edits.gstin)?.toUpperCase() ?? null;
  copy.company.pan = nullable(edits.pan)?.toUpperCase() ?? null;
  copy.company.gstRegistrationType = nullable(edits.gstRegistrationType);
  copy.company.state = nullable(edits.state);
  copy.company.address = nullable(edits.address);
  copy.company.phone = nullable(edits.phone);
  copy.company.email = nullable(edits.email);
  copy.company.creditPeriod = nullable(edits.creditPeriod);
  if (!Array.isArray(copy.company.bankDetails)) copy.company.bankDetails = [];

  copy.invoice.voucherType = edits.voucherType || "Purchase";
  copy.invoice.invoiceNo = edits.invoiceNo.trim();
  copy.invoice.billMonth = nullable(edits.billMonth);
  copy.invoice.invoiceDate = nullable(edits.invoiceDate);
  copy.invoice.dueDate = nullable(edits.dueDate);
  copy.invoice.paymentTerms = nullable(edits.paymentTerms);
  copy.invoice.placeOfSupply = nullable(edits.placeOfSupply);
  copy.invoice.isOptional = Boolean(edits.isOptional);
  copy.invoice.reverseCharge = Boolean(edits.reverseCharge);
  copy.invoice.narration = nullable(edits.narration);

  const paise = rupeesStringToPaise(edits.amountRupees);
  if (paise !== null) {
    copy.invoice.totalAmount = paise;
  }

  copy.invoice.ledgerEntries = edits.ledgerEntries
    .filter((l) => l.ledgerName.trim() !== "")
    .map((l) => ({
      ledgerName: l.ledgerName.trim(),
      amount: rupeesStringToPaise(l.amountRupees) ?? 0,
      costCentre: nullable(l.costCentre),
      hsnSac: nullable(l.hsnSac),
      gstRatePercent: nullable(l.gstRatePercent),
    }));

  if (!Array.isArray(copy.invoice.items)) copy.invoice.items = [];
  if (!copy.invoice.data || typeof copy.invoice.data !== "object") {
    copy.invoice.data = { tables: [], notes: [] };
  }

  // Ensure legacy keys from older backend never trigger Zod validation errors
  delete copy.utilityAccount;
  delete copy.company.shortCode;
  delete copy.company.cin;
  delete copy.invoice.billData;

  return copy;
}

export function extractInvoiceDisplayLabel(inv: ServerInvoice): string {
  const bd: any = inv.data || inv.billData || {};
  return (
    inv.company?.name ||
    bd?.company?.name ||
    bd?.provider?.name ||
    (inv.invoiceNo ? `Bill #${inv.invoiceNo}` : `Invoice ${inv.id.slice(0, 8)}`)
  );
}

export function extractInvoiceLedgerSummary(inv: ServerInvoice): string {
  const entries = inv.ledgerEntries || [];
  if (entries.length === 0) return "";
  const names = [...new Set(entries.map((e) => e.ledgerName).filter(Boolean))];
  if (names.length <= 2) return names.join(", ");
  return `${names.slice(0, 2).join(", ")} +${names.length - 2}`;
}
