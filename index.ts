// Supabase Edge Function: verify-razorpay-payment
//
// Deploy with:
//   supabase functions deploy verify-razorpay-payment
// Required secret: RAZORPAY_KEY_SECRET

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

async function hmacSha256Hex(secret: string, message: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: userData, error: userErr } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", "")
    );
    if (userErr || !userData?.user) throw new Error("Not authenticated.");
    const callerId = userData.user.id;

    const { payment_row_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();
    if (!payment_row_id || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw new Error("Missing payment verification fields.");
    }

    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET")!;
    const expectedSignature = await hmacSha256Hex(keySecret, `${razorpay_order_id}|${razorpay_payment_id}`);
    if (expectedSignature !== razorpay_signature) {
      throw new Error("Payment signature verification failed.");
    }

    const { data: paymentRow, error: fetchErr } = await supabase
      .from("payments")
      .select("*")
      .eq("id", payment_row_id)
      .eq("razorpay_order_id", razorpay_order_id)
      .single();
    if (fetchErr || !paymentRow) throw new Error("Payment record not found.");
    if (paymentRow.payer_id !== callerId) throw new Error("Not authorized for this payment.");

    const { data: invoiceNumber } = await supabase.rpc("next_invoice_number");

    const { error: updatePayErr } = await supabase
      .from("payments")
      .update({
        razorpay_payment_id,
        razorpay_signature,
        status: "paid",
        paid_at: new Date().toISOString(),
        invoice_number: invoiceNumber,
        method: "razorpay",
      })
      .eq("id", payment_row_id);
    if (updatePayErr) throw updatePayErr;

    const { data: application, error: appErr } = await supabase
      .from("applications")
      .select("id, job_id, user_id, jobs(title, user_id)")
      .eq("id", paymentRow.application_id)
      .single();
    if (appErr || !application) throw new Error("Booking not found.");

    const { data: updatedApp, error: transErr } = await supabase
      .from("applications")
      .update({
        tracking_status: "payment_completed",
        payment_status: "paid",
        final_cost: paymentRow.amount,
      })
      .eq("id", application.id)
      .select()
      .single();
    if (transErr) throw transErr;

    await supabase.from("application_status_history").insert({
      application_id: application.id,
      job_id: application.job_id,
      from_status: "completed",
      to_status: "payment_completed",
      changed_by: callerId,
      note: `Payment verified (Invoice ${invoiceNumber}).`,
    });

    // Credit the worker's wallet with their net payout (amount minus the
    // platform fee and tax, which the platform/gov keep respectively).
    //
    // This MUST go through the credit_wallet() RPC rather than a
    // "select balance, compute in JS, upsert" — that pattern is not
    // atomic and can race with a concurrent withdrawal approval,
    // silently overwriting (losing) whichever update commits second.
    // credit_wallet() locks the wallet row and updates it in one
    // database transaction, the same way admin_review_withdrawal() does.
    const payout = Math.round((paymentRow.amount - paymentRow.platform_fee - paymentRow.tax_amount) * 100) / 100;
    if (payout > 0) {
      const { error: creditErr } = await supabase.rpc("credit_wallet", {
        p_user_id: application.user_id,
        p_amount: payout,
        p_reference_type: "payment",
        p_reference_id: String(paymentRow.id),
        p_description: `Payment for "${application.jobs.title}" (Invoice ${invoiceNumber})`,
      });
      if (creditErr) throw creditErr;
    }

    await supabase.from("notifications").insert({
      user_id: application.user_id,
      title: "Payment Received",
      message: `Payment for "${application.jobs.title}" was completed. Invoice ${invoiceNumber}.`,
      type: "payment",
      reference_id: String(application.job_id),
      is_read: false,
    });

    return new Response(JSON.stringify({ application: updatedApp, invoice_number: invoiceNumber }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
