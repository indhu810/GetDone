import React, { useState } from "react";
import { toast } from "react-hot-toast";
import { ArrowDownTrayIcon } from "@heroicons/react/24/solid";
import { getInvoiceData } from "../lib/payments";
import { downloadInvoicePdf } from "../lib/invoice";

export default function InvoiceButton({ applicationId, customerName, workerName }) {
  const [busy, setBusy] = useState(false);

  const handleDownload = async () => {
    setBusy(true);
    try {
      const payment = await getInvoiceData(applicationId);
      if (!payment) {
        toast.error("No paid invoice found for this booking yet.");
        return;
      }
      downloadInvoicePdf(payment, { customerName, workerName });
    } catch (err) {
      toast.error(err.message || "Could not generate invoice.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      onClick={handleDownload}
      disabled={busy}
      className="flex items-center gap-2 border border-slate-200 hover:bg-slate-50 disabled:opacity-60 text-slate-700 text-sm font-semibold px-4 py-2.5 rounded-xl transition"
    >
      <ArrowDownTrayIcon className="w-4 h-4" />
      {busy ? "Preparing..." : "Download Invoice"}
    </button>
  );
}
