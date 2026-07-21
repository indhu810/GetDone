import { supabase } from "../supabaseClient";

let razorpayScriptPromise = null;

/** Lazily loads the Razorpay Checkout script (window.Razorpay). */
export function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => reject(new Error("Failed to load Razorpay checkout script."));
    document.body.appendChild(script);
  });
  return razorpayScriptPromise;
}

/**
 * Creates a Razorpay order for a completed booking.
 * The amount is computed server-side (Edge Function) from the application's
 * final_cost — never trust an amount sent from the client.
 */
export async function createPaymentOrder(applicationId) {
  const { data, error } = await supabase.functions.invoke("create-razorpay-order", {
    body: { application_id: applicationId },
  });
  if (error) throw new Error(error.message || "Could not start payment.");
  return data; // { key_id, order_id, amount, currency, payment_row_id }
}

/**
 * Opens the Razorpay Checkout modal. On success, verifies the payment
 * signature server-side and returns the updated application row.
 */
export async function payWithRazorpay({ order, jobTitle, customerName, customerEmail, onSuccess, onError }) {
  await loadRazorpayScript();

  const rzp = new window.Razorpay({
    key: order.key_id,
    amount: order.amount,
    currency: order.currency,
    name: "GetDone",
    description: jobTitle,
    order_id: order.order_id,
    prefill: { name: customerName, email: customerEmail },
    theme: { color: "#2563eb" },
    handler: async (response) => {
      try {
        const { data, error } = await supabase.functions.invoke("verify-razorpay-payment", {
          body: {
            payment_row_id: order.payment_row_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          },
        });
        if (error) throw new Error(error.message || "Payment verification failed.");
        onSuccess?.(data);
      } catch (e) {
        onError?.(e);
      }
    },
    modal: {
      ondismiss: () => onError?.(new Error("Payment cancelled.")),
    },
  });

  rzp.open();
}

export async function getInvoiceData(applicationId) {
  const { data, error } = await supabase
    .from("payments")
    .select("*, applications(*, jobs(title, location, fulladdress))")
    .eq("application_id", applicationId)
    .eq("status", "paid")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}
