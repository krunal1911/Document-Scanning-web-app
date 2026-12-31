export interface EmployeeSubmissionItem {
  id: string;
  companyName: string;
  invoiceNo?: string | null;
  billMonth?: string | null;
  invoiceDate?: string | null;
  totalAmount: string;
  voucherType: string;
  syncStatus: string;
  submittedAt: number;
  fileName: string;
  fileType: "pdf" | "image";
}

function storageKey(userScope: string): string {
  const clean = userScope.trim().toLowerCase().replace(/[^a-z0-9._@-]/g, "_");
  return `doc_uploader_emp_history_v1:${clean || "unknown"}`;
}

export function loadEmployeeHistory(userScope: string): EmployeeSubmissionItem[] {
  if (typeof window === "undefined" || !userScope.trim()) return [];
  try {
    const raw = window.localStorage.getItem(storageKey(userScope));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as EmployeeSubmissionItem[]) : [];
  } catch {
    return [];
  }
}

export function saveEmployeeHistory(userScope: string, items: EmployeeSubmissionItem[]): void {
  if (typeof window === "undefined" || !userScope.trim()) return;
  try {
    window.localStorage.setItem(storageKey(userScope), JSON.stringify(items.slice(0, 500)));
  } catch {
    // Ignore storage quota errors
  }
}

export function appendEmployeeHistory(
  userScope: string,
  newItems: EmployeeSubmissionItem[]
): EmployeeSubmissionItem[] {
  const existing = loadEmployeeHistory(userScope);
  const existingIds = new Set(existing.map((i) => i.id));
  const merged = [...newItems.filter((i) => !existingIds.has(i.id)), ...existing]
    .sort((a, b) => b.submittedAt - a.submittedAt)
    .slice(0, 500);
  saveEmployeeHistory(userScope, merged);
  return merged;
}
