import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  ServerInvoice,
  extractInvoiceDisplayLabel,
  formatDateDisplay,
  monthDisplayLabel,
} from "./types";

export function exportInvoicesToPdf(
  invoices: ServerInvoice[],
  monthKey: string | null,
  employeeLabel: string,
  filterLabel?: string | null
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const periodLabel = monthKey ? monthDisplayLabel(monthKey) : "All Months";
  const scopeSuffix =
    filterLabel && filterLabel.toLowerCase() !== "all" ? ` (${filterLabel})` : "";

  const accepted = invoices.filter((i) => i.isAccepted === true).length;
  const notAccepted = invoices.filter((i) => !i.isAccepted).length;
  const failed = invoices.filter((i) => (i.syncStatus || "").toLowerCase() === "failed").length;
  const totalAmount = invoices.reduce((sum, inv) => {
    const val = Number(String(inv.totalAmount ?? "0").replace(/,/g, ""));
    return sum + (Number.isFinite(val) ? val : 0);
  }, 0);

  // Header banner
  doc.setFillColor(11, 74, 153);
  doc.roundedRect(28, 24, 786, 56, 6, 6, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.setFont("helvetica", "bold");
  doc.text(`Document Uploader — ${periodLabel}${scopeSuffix} Report`, 44, 49);
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Prepared by: ${employeeLabel || "Office User"}   |   Generated: ${new Date().toLocaleString("en-IN")}`,
    44,
    67
  );

  doc.setTextColor(20, 28, 43);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text(
    `Total: ${invoices.length}   |   Accepted: ${accepted}   |   Not Accepted: ${notAccepted}   |   Failed: ${failed}   |   Total Amount: Rs. ${totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    30,
    102
  );

  const rows = invoices.map((inv, idx) => {
    const syncRaw = (inv.syncStatus || "draft").toLowerCase();
    const statusLabel =
      syncRaw === "synced" ? "Synced" : syncRaw === "failed" ? "Failed" : "Draft";
    const accLabel = inv.isAccepted ? "Accepted" : "Not Accepted";
    const amt = Number(String(inv.totalAmount ?? "0").replace(/,/g, ""));
    const amtText = Number.isFinite(amt)
      ? amt.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : "-";

    return [
      String(idx + 1),
      extractInvoiceDisplayLabel(inv),
      inv.invoiceNo || "-",
      inv.voucherType || "Purchase",
      formatDateDisplay(inv.invoiceDate || inv.billMonth),
      amtText,
      statusLabel,
      accLabel,
    ];
  });

  autoTable(doc, {
    startY: 114,
    margin: { left: 28, right: 28 },
    head: [["#", "Company / Bill", "Invoice No.", "Voucher", "Date", "Amount (Rs.)", "Sync Status", "Approval"]],
    body: rows,
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 5 },
    alternateRowStyles: { fillColor: [248, 250, 253] },
  });

  const safeFilter =
    filterLabel && filterLabel.toLowerCase() !== "all"
      ? `${filterLabel.replace(/\s+/g, "_")}_`
      : "";
  const safePeriod = periodLabel.replace(/\s+/g, "_");
  doc.save(`History_${safeFilter}${safePeriod}.pdf`);
}
