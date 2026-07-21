import { jsPDF } from "jspdf";
import { formatCurrency } from "./currency";

/**
 * Generates and downloads a PDF invoice for a completed, paid booking.
 * `payment` is a row from `payments` (joined with applications/jobs),
 * as returned by lib/payments.js -> getInvoiceData().
 */
export function downloadInvoicePdf(payment, { customerName, workerName } = {}) {
  const job = payment.applications?.jobs;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const left = 48;
  let y = 60;

  doc.setFontSize(20).setFont(undefined, "bold").text("GetDone", left, y);
  doc.setFontSize(10).setFont(undefined, "normal").text("Service Invoice", left, y + 16);

  doc.setFontSize(10);
  doc.text(`Invoice #: ${payment.invoice_number || "-"}`, 400, y - 4);
  doc.text(`Date: ${new Date(payment.paid_at || payment.created_at).toLocaleDateString()}`, 400, y + 12);

  y += 50;
  doc.setDrawColor(220).line(left, y, 547, y);
  y += 24;

  doc.setFont(undefined, "bold").text("Service", left, y);
  doc.setFont(undefined, "normal").text(job?.title || "-", left + 90, y);
  y += 18;
  doc.setFont(undefined, "bold").text("Location", left, y);
  doc.setFont(undefined, "normal").text(job?.fulladdress || job?.location || "-", left + 90, y);
  y += 18;
  if (customerName) {
    doc.setFont(undefined, "bold").text("Customer", left, y);
    doc.setFont(undefined, "normal").text(customerName, left + 90, y);
    y += 18;
  }
  if (workerName) {
    doc.setFont(undefined, "bold").text("Worker", left, y);
    doc.setFont(undefined, "normal").text(workerName, left + 90, y);
    y += 18;
  }

  y += 20;
  doc.setDrawColor(220).line(left, y, 547, y);
  y += 24;

  const rows = [
    ["Service Cost", formatCurrency(payment.amount - payment.platform_fee - payment.tax_amount)],
    ["Platform Fee", formatCurrency(payment.platform_fee)],
    ["Tax (GST)", formatCurrency(payment.tax_amount)],
  ];
  rows.forEach(([label, value]) => {
    doc.setFont(undefined, "normal").text(label, left, y);
    doc.text(value, 480, y, { align: "right" });
    y += 18;
  });

  y += 8;
  doc.setDrawColor(0).line(left, y, 547, y);
  y += 22;
  doc.setFont(undefined, "bold").setFontSize(13);
  doc.text("Total Paid", left, y);
  doc.text(formatCurrency(payment.amount), 480, y, { align: "right" });

  y += 40;
  doc.setFont(undefined, "normal").setFontSize(9).setTextColor(120);
  doc.text("Paid via Razorpay. This is a computer-generated invoice.", left, y);

  doc.save(`Invoice-${payment.invoice_number || payment.id}.pdf`);
}
