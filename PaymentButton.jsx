import React, { useState } from "react";
import { toast } from "react-hot-toast";
import { CreditCardIcon } from "@heroicons/react/24/solid";
import { createPaymentOrder, payWithRazorpay } from "../lib/payments";
import { formatCurrency } from "../lib/currency";

/**
 * Shown to the hirer once a booking's tracking_status === 'completed'.
 * On success calls `onPaid(updatedApplication)` so the parent can refresh
 * its state (tracking_status becomes 'payment_completed').
 */
export default function PaymentButton({ applicationId, jobTitle, customerName, customerEmail, onPaid }) {
  const [busy, setBusy] = useState(false);

  const handlePay = async () => {
    setBusy(true);
    try {
      const order = await createPaymentOrder(applicationId);
      await payWithRazorpay({
        order,
        jobTitle,
        customerName,
        customerEmail,
        onSuccess: (result) => {
          toast.success(`Payment successful! Invoice ${result.invoice_number}`);
          onPaid?.(result.application);
        },
        onError: (err) => {
          toast.error(err.message || "Payment failed.");
        },
      });
    } catch (err) {
      toast.error(err.message || "Could not start payment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      onClick={handlePay}
      disabled={busy}
      className="flex items-center gap-2 bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition"
    >
      <CreditCardIcon className="w-4 h-4" />
      {busy ? "Starting payment..." : "Pay Now"}
    </button>
  );
}

// Small helper to preview the computed total before opening checkout, purely
// for display (the authoritative amount is always computed server-side).
export function estimateTotal(baseCost) {
  const base = Number(baseCost) || 0;
  const platformFee = Math.round(base * 0.05 * 100) / 100;
  const tax = Math.round((base + platformFee) * 0.18 * 100) / 100;
  return { base, platformFee, tax, total: base + platformFee + tax, formatted: formatCurrency(base + platformFee + tax) };
}
