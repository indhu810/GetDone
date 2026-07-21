# Upgrade Notes — Full Booking Lifecycle, Live GPS Tracking, Payments & Invoices

This adds three feature areas on top of the existing GetDone app (React + Vite +
Supabase). It builds directly on the existing `applications`/`jobs` tables and
the existing tracking-stage pattern already in the codebase — nothing was
rewritten from scratch.

## 1. What was added

### A. Full booking lifecycle
`applications.tracking_status` now has 8 stages instead of 4:

```
accepted → on_the_way → arrived → in_progress → pending_confirmation
        → completed → payment_completed → closed
(+ cancelled / disputed as stop states, unchanged)
```

- `src/lib/tracking.js` — stage list + helper predicates
- `src/server/Jobserver.js` — `markOnTheWay`, `markArrived`, `markPaymentCompleted`,
  `closeBooking`, `setFinalCost`, updated `ALLOWED_TRANSITIONS`
- `src/components/StatusTracker.jsx` — renders the extended stepper + the
  right action button for each stage/role
- `src/components/Application.jsx` (worker view) and
  `src/components/MyPostedJobs.jsx` (hirer view) — wired to the new handlers

### B. Live GPS worker tracking + map
- `db/full_lifecycle_gps_payments.sql` — new `worker_live_locations` table
  (RLS: only the worker and the job's hirer can read/write it), realtime enabled
- `src/lib/liveTracking.js` — worker broadcasts `navigator.geolocation.watchPosition`
  into that table (throttled ~4s); hirer subscribes via Supabase Realtime
- `src/lib/googleMaps.js` — lazy-loads the Google Maps JS SDK once
- `src/components/LiveTrackingMap.jsx` — shows the worker's live marker, the
  job address (geocoded once, then cached on `jobs.job_lat/job_lng`), a driving
  route (Directions API), live distance + ETA
- Automatically shown inside `StatusTracker` while the stage is
  `on_the_way` / `arrived` / `in_progress`

### C. Payments (Razorpay) + PDF invoices
Razorpay was used because it natively supports UPI, cards, netbanking and
wallets for Indian customers — the request in your requirements doc, and this
app's currency (`₹`) and bank references already assume an India-based flow.
If you'd rather use Stripe or another provider, the same two-function
pattern (create-order / verify-payment) applies — say the word and I can swap it.

- `db/full_lifecycle_gps_payments.sql` — new `payments` table + `next_invoice_number()`
- `supabase/functions/create-razorpay-order/` — Edge Function; computes the
  amount **server-side** from `applications.final_cost` (+ 5% platform fee +
  18% GST), never trusts a client-supplied amount
- `supabase/functions/verify-razorpay-payment/` — Edge Function; verifies the
  HMAC-SHA256 signature Razorpay sends back, marks the payment `paid`, moves
  the booking to `payment_completed`, generates the invoice number
- `src/lib/payments.js` / `src/components/PaymentButton.jsx` — client checkout flow
- `src/lib/invoice.js` / `src/components/InvoiceButton.jsx` — client-side PDF
  invoice generation (jsPDF), no server round-trip needed to render the PDF

Money never touches the browser except through Razorpay's own hosted
Checkout widget — all amount computation and signature verification happens
in the Edge Functions with your secret key, which is never shipped to the client.

## 2. Setup steps (in order)

1. **Run the SQL migration** in the Supabase SQL editor:
   `db/full_lifecycle_gps_payments.sql`
   (run after the existing `schema.sql` / `db/*.sql` files, as before)

2. **Get a Google Maps API key** (Google Cloud Console → APIs & Services):
   enable *Maps JavaScript API*, *Geocoding API*, *Directions API*, then add
   `VITE_GOOGLE_MAPS_API_KEY=...` to your `.env` (see `.env.example`).

3. **Get Razorpay keys** (dashboard.razorpay.com → Settings → API Keys):
   - Deploy the two Edge Functions:
     ```
     supabase functions deploy create-razorpay-order
     supabase functions deploy verify-razorpay-payment
     ```
   - Set the secrets (server-side only, never in `.env`):
     ```
     supabase secrets set RAZORPAY_KEY_ID=rzp_live_or_test_xxx
     supabase secrets set RAZORPAY_KEY_SECRET=xxxxxxxxxxxx
     ```

4. **Install the new frontend dependency**:
   ```
   npm install
   ```
   (`jspdf` was added to `package.json` for invoice PDFs.)

5. Test the full flow end-to-end in Razorpay **test mode** first
   (test card/UPI credentials are in the Razorpay docs) before going live.

## 4. Wallet backend, profile image upload, admin role (added after the above)

### Wallet
- `db/wallet_admin_avatar.sql` — `wallets` + `transactions` tables, RLS, and a
  `request_withdrawal()` Postgres function (atomic balance check + debit)
- `verify-razorpay-payment` Edge Function now also **credits the worker's
  wallet** (amount minus platform fee and tax) the moment a payment is verified
- `src/lib/wallet.js`, `src/components/Wallet.jsx` — real balance, real
  transaction history, real withdrawal request (no more mock data)
- **Note:** withdrawal is currently *simulated* — it debits the balance and
  logs a `pending` transaction, but there's no real bank payout integration
  yet (that would need something like RazorpayX Payouts). Say the word if
  you want that wired up next.

### Profile image upload
- `db/wallet_admin_avatar.sql` — creates a public `avatars` Storage bucket
  with per-user folder RLS (`{user_id}/avatar.ext`), adds `profiles.avatar_url`
  if missing
- `src/lib/avatar.js`, wired into `src/components/AccountDashboard.jsx` — a
  small camera-icon button on the profile avatar opens a file picker and
  uploads directly to Storage

### Admin role
- `db/wallet_admin_avatar.sql` — `profiles.role` now allows `'admin'`,
  `profiles.is_banned` column, an `is_admin()` security-definer helper, and
  admin-only RLS read/update policies on profiles/jobs/applications/payments
- `src/components/AdminRoute.jsx` — route guard, only lets `role='admin'` through
- `src/pages/AdminDashboard.jsx` — new `/admin` page: platform stats
  (users, active/pending/closed bookings, total revenue), a users table
  (ban/unban), a jobs table (delete), a payments table
- `src/components/ProtectedRoute.jsx` — now also checks `is_banned` and signs
  a banned user out with a message, so the Ban button actually does something

**To make your own account an admin**, run this once in the Supabase SQL editor:
```sql
UPDATE public.profiles SET role = 'admin' WHERE email = 'you@example.com';
```
Then visit `/admin` while logged in as that account.

### A couple of things worth knowing
- Every user in this app currently gets `role: 'worker'` at signup — the
  Customer/Worker distinction isn't actually enforced anywhere else in the
  app (anyone can both post and apply to jobs). I didn't change that
  existing behavior; `role` is now just also allowed to be `'admin'`.
- The admin panel is intentionally a solid v1 (stats + moderation), not the
  full analytics/charts/export dashboard from the original requirements doc —
  say if you want charts/exports added.

## 5. Route history, bank linking, withdrawal approvals, activity timeline

### Route history (not just the latest point)
- `db/route_history_bank_withdrawals.sql` — new `worker_routes` table:
  every GPS point is logged (lat/lng/speed/heading/accuracy/recorded_at),
  RLS scoped to worker + job's hirer + admin
- `src/lib/liveTracking.js` — `startSharingLocation()` now inserts into
  `worker_routes` on every throttled update, alongside the existing
  `worker_live_locations` upsert; added `getRouteHistory()`,
  `subscribeToRouteHistory()`, `totalRouteDistanceKm()`
- `src/components/LiveTrackingMap.jsx` — draws the actual traveled path as
  a green polyline (distinct from the blue suggested-route line from
  Directions API) and shows "X km traveled" live

### Worker activity timeline
- Reuses the existing `application_status_history` table (already logging
  every stage transition with a timestamp) — no new table needed
- `src/components/ActivityTimeline.jsx` — new component rendering that
  history as a vertical timeline
- Wired into `StatusTracker` as a collapsible "View activity timeline" link,
  visible to both hirer and worker (and admin, via a new RLS policy)

### Bank account linking
- `db/route_history_bank_withdrawals.sql` — new `bank_accounts` table
  (account holder, bank name, account number, IFSC, UPI ID), RLS: owner +
  admin only
- `src/lib/wallet.js` — `getBankAccounts`, `addBankAccount`,
  `deleteBankAccount`, `setPrimaryBankAccount`
- `src/components/Wallet.jsx` — new "Bank Accounts" section: add/remove
  accounts, mark one primary, masked account numbers in the UI

### Withdrawal approval workflow
- `db/route_history_bank_withdrawals.sql` — new `withdrawals` table
  (status: pending/approved/rejected/paid), linked to a `bank_account_id`
  and the underlying `transactions` ledger row; `request_withdrawal()` is
  now `request_withdrawal(amount, bank_account_id)` — replaces the old
  single-argument version
- `src/components/Wallet.jsx` — withdrawing now requires picking a linked
  bank account first; a new "Withdrawal Requests" list shows live status
- **Still needed for a real payout**: an admin action to move a withdrawal
  from `approved` → `paid` (and, later, a real payout API call). Not
  built yet — flagged below.

### Not built yet (next phase)
- **Route playback** (play/pause/speed/timeline scrubber replaying a
  finished route) — the data (`worker_routes`) is now being collected, so
  this only needs a new frontend component reading `getRouteHistory()`.
- **Admin dashboard extensions** — live worker-locations map, route
  history viewer, ratings, and backup-status panel are still not added
  (withdrawals is now done — see Phase 3 below).
- **Backup validation** — `db/route_history_bank_withdrawals.sql` adds a
  `backup_log` table for tracking export/restore-check runs, but nothing
  populates it yet.
- Feedback is still the same combined rating+review as before.

## Setup steps for this phase
1. Run `db/route_history_bank_withdrawals.sql` in the Supabase SQL editor
   (after `wallet_admin_avatar.sql`)
2. No new frontend dependencies — `npm install` isn't required for this phase
3. Test: as a worker, click "Start Work"/"On the way" so location sharing is
   active — the green traveled-path line should extend on the hirer's map
   as you move. As either role, go to Wallet → add a bank account → try a
   withdrawal → it should show up under "Withdrawal Requests" as `pending`.

## 6. Forgot/Reset Password + Admin Withdrawal Approvals

### Forgot / Reset Password
- `src/components/ForgotPassword.jsx` — new page at `/forgot-password`,
  calls `supabase.auth.resetPasswordForEmail()`
- `src/components/ResetPassword.jsx` — new page at `/reset-password`
  (the link target from that email), listens for the `PASSWORD_RECOVERY`
  auth event, then calls `supabase.auth.updateUser({ password })`
- `src/components/Login.jsx` — added a "Forgot password?" link
- `src/App.jsx` — registered both new routes
- **Supabase setup needed**: in your Supabase Dashboard → Authentication →
  URL Configuration, make sure your site URL (and `http://localhost:5173`
  for local testing) is in the allowed Redirect URLs list, or the reset
  link will fail to redirect back into the app.

### Admin: withdrawal approve / reject / mark paid
- `db/admin_withdrawal_actions.sql` — new `admin_review_withdrawal()`
  Postgres function (SECURITY DEFINER, admin-only): approving just flips
  status, **rejecting atomically refunds the wallet** (credits the balance
  back, logs a new transaction, marks the original debit `failed`), and
  marking paid finalizes the linked transaction as `completed`
- `src/lib/admin.js` — `getAllWithdrawals()`, `reviewWithdrawal()`
- `src/pages/AdminDashboard.jsx` — new "Withdrawals" tab: table of every
  request with Approve/Reject (when pending) or Mark Paid (when approved)

## Setup steps for this phase
1. Run `db/admin_withdrawal_actions.sql` in the Supabase SQL editor (after
   `route_history_bank_withdrawals.sql`)
2. In Supabase Dashboard → Authentication → URL Configuration, add your
   site URL / `http://localhost:5173` to the allowed redirect URLs
3. Test forgot-password: Login page → "Forgot password?" → enter your
   email → check inbox → click the link → set a new password
4. Test withdrawal approval: as a worker, request a withdrawal in Wallet →
   log in as an admin account → Admin Dashboard → Withdrawals tab →
   Approve → Mark Paid (or Reject and confirm the worker's wallet balance
   goes back up)

## 3. Notes / things to decide next

- The 5% platform fee and 18% GST rate are hardcoded in
  `create-razorpay-order/index.ts` — change `PLATFORM_FEE_RATE` / `TAX_RATE`
  there if your actual rates differ.
- "Cash" as a payment method isn't wired to the payment gateway (it wouldn't
  need Razorpay) — if you want a cash-collected flow, that's a small addition
  to `StatusTracker`/`Jobserver.js` (just marks `payment_completed` directly).
