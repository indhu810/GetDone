import React, { useState } from "react";
import {
  CheckCircleIcon,
  ClockIcon,
  PlayCircleIcon,
  XCircleIcon,
  ExclamationTriangleIcon,
  MapPinIcon,
  TruckIcon,
  FlagIcon,
} from "@heroicons/react/24/solid";
import { TRACKING_STAGES, getStageIndex, isStopped, isLiveTrackable, isAwaitingPayment } from "../lib/tracking";
import LiveTrackingMap from "./LiveTrackingMap";
import PaymentButton from "./PaymentButton";
import InvoiceButton from "./InvoiceButton";
import ActivityTimeline from "./ActivityTimeline";

/**
 * Visual tracker for the full job execution lifecycle:
 *   accepted -> on_the_way -> arrived -> in_progress -> pending_confirmation
 *            -> completed -> payment_completed -> closed
 * plus the stopped states: cancelled / disputed.
 *
 * Renders a horizontal stepper + role-aware action buttons + (once
 * relevant) a live GPS map, a Pay Now button, and an invoice download.
 *
 * Props:
 *  - trackingStatus: current stage key (or null/undefined if not started)
 *  - role: 'hirer' | 'worker'
 *  - timestamps: { accepted_at, on_the_way_at, arrived_at, started_at,
 *      completion_requested_at, completed_at, closed_at, cancelled_at }
 *  - checkinLat, checkinLng: worker's GPS position captured at "Start Work"
 *  - cancelReason, disputeReason: strings
 *  - busy: boolean (disables all action buttons while a request is in flight)
 *  - onStart, onMarkOnTheWay, onMarkArrived, onRequestCompletion,
 *    onConfirmCompletion, onReopen, onReportIssue, onCancel, onClose: callbacks
 *  - applicationId, workerId, jobId, jobTitle, jobAddress, jobLat, jobLng:
 *      needed for the live map + payments + invoice
 *  - finalCost: hirer-entered final cost (required before "Pay Now" works)
 *  - customerName, customerEmail, workerName: used for Razorpay prefill / invoice
 *  - onPaid(updatedApplication): called after a successful payment
 */
export default function StatusTracker({
  trackingStatus,
  role = "worker",
  timestamps = {},
  checkinLat,
  checkinLng,
  cancelReason,
  disputeReason,
  busy = false,
  onStart,
  onMarkOnTheWay,
  onMarkArrived,
  onRequestCompletion,
  onConfirmCompletion,
  onReopen,
  onReportIssue,
  onCancel,
  onClose,
  applicationId,
  workerId,
  jobId,
  jobTitle,
  jobAddress,
  jobLat,
  jobLng,
  finalCost,
  customerName,
  customerEmail,
  workerName,
  onPaid,
}) {
  const [showCancelPrompt, setShowCancelPrompt] = useState(false);
  const [showDisputePrompt, setShowDisputePrompt] = useState(false);
  const [reasonText, setReasonText] = useState("");
  const [showTimeline, setShowTimeline] = useState(false);

  if (!trackingStatus) {
    return (
      <div className="text-xs text-slate-400 italic">Tracking begins once the worker is accepted.</div>
    );
  }

  const stopped = isStopped(trackingStatus);
  const currentIndex = getStageIndex(trackingStatus);

  const fmt = (iso) => (iso ? new Date(iso).toLocaleString() : null);

  const submitCancel = () => {
    onCancel?.(reasonText);
    setShowCancelPrompt(false);
    setReasonText("");
  };

  const submitDispute = () => {
    onReportIssue?.(reasonText);
    setShowDisputePrompt(false);
    setReasonText("");
  };

  return (
    <div className="space-y-4">
      {/* Stopped-state banner */}
      {stopped && (
        <div
          className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-semibold ${
            trackingStatus === "cancelled"
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-amber-50 border-amber-200 text-amber-700"
          }`}
        >
          {trackingStatus === "cancelled" ? (
            <XCircleIcon className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <ExclamationTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <div>
            <p>{trackingStatus === "cancelled" ? "This booking was cancelled." : "A dispute was raised on this booking."}</p>
            {trackingStatus === "cancelled" && cancelReason && (
              <p className="font-normal text-red-600 mt-0.5">Reason: {cancelReason}</p>
            )}
            {trackingStatus === "disputed" && disputeReason && (
              <p className="font-normal text-amber-600 mt-0.5">Reason: {disputeReason}</p>
            )}
          </div>
        </div>
      )}

      {/* Stepper */}
      {!stopped && (
        <div className="flex items-center overflow-x-auto pb-1">
          {TRACKING_STAGES.map((stage, idx) => {
            const done = idx < currentIndex;
            const active = idx === currentIndex;
            const isLast = idx === TRACKING_STAGES.length - 1;
            return (
              <React.Fragment key={stage.key}>
                <div className="flex flex-col items-center min-w-[60px]">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center border-2 ${
                      done
                        ? "bg-emerald-500 border-emerald-500 text-white"
                        : active
                        ? "bg-blue-600 border-blue-600 text-white"
                        : "bg-white border-slate-300 text-slate-300"
                    }`}
                  >
                    {done ? (
                      <CheckCircleIcon className="w-5 h-5" />
                    ) : active ? (
                      <PlayCircleIcon className="w-5 h-5" />
                    ) : (
                      <ClockIcon className="w-4 h-4" />
                    )}
                  </div>
                  <span
                    className={`text-[9px] font-bold mt-1 text-center leading-tight ${
                      active ? "text-blue-700" : done ? "text-emerald-700" : "text-slate-400"
                    }`}
                  >
                    {stage.short}
                  </span>
                </div>
                {!isLast && (
                  <div
                    className={`flex-1 h-0.5 mb-4 min-w-[16px] ${idx < currentIndex ? "bg-emerald-400" : "bg-slate-200"}`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* Timestamps */}
      {!stopped && (
        <div className="text-[10px] text-slate-400 space-y-0.5">
          {fmt(timestamps.accepted_at) && <p>Accepted: {fmt(timestamps.accepted_at)}</p>}
          {fmt(timestamps.on_the_way_at) && <p>On the way: {fmt(timestamps.on_the_way_at)}</p>}
          {fmt(timestamps.arrived_at) && <p>Arrived: {fmt(timestamps.arrived_at)}</p>}
          {fmt(timestamps.started_at) && <p>Started: {fmt(timestamps.started_at)}</p>}
          {fmt(timestamps.completion_requested_at) && (
            <p>Marked done: {fmt(timestamps.completion_requested_at)}</p>
          )}
          {fmt(timestamps.completed_at) && <p>Completed: {fmt(timestamps.completed_at)}</p>}
          {fmt(timestamps.closed_at) && <p>Closed: {fmt(timestamps.closed_at)}</p>}
        </div>
      )}

      {/* Live GPS map — visible while the worker is on the way / arrived / working */}
      {!stopped && isLiveTrackable(trackingStatus) && applicationId && (
        <LiveTrackingMap
          applicationId={applicationId}
          workerId={workerId}
          jobId={jobId}
          jobAddress={jobAddress}
          jobLat={jobLat}
          jobLng={jobLng}
          role={role}
          trackingStatus={trackingStatus}
        />
      )}

      {/* Worker's location check-in (visible to the hirer, captured at Start Work) */}
      {!stopped && role === "hirer" && typeof checkinLat === "number" && typeof checkinLng === "number" && (
        <a
          href={`https://www.google.com/maps?q=${checkinLat},${checkinLng}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 hover:text-blue-700 hover:underline"
        >
          <MapPinIcon className="w-3.5 h-3.5" />
          View worker's check-in location
        </a>
      )}

      {/* Role-aware actions */}
      {!stopped && (
        <div className="flex flex-wrap items-center gap-2">
          {role === "worker" && trackingStatus === "accepted" && (
            <>
              <button
                disabled={busy}
                onClick={onMarkOnTheWay}
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-xl transition"
              >
                <TruckIcon className="w-4 h-4" /> I'm On My Way
              </button>
              <button
                disabled={busy}
                onClick={onStart}
                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold px-4 py-2 rounded-xl transition"
              >
                Start Work Directly
              </button>
            </>
          )}

          {role === "worker" && trackingStatus === "on_the_way" && (
            <button
              disabled={busy}
              onClick={onMarkArrived}
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-xl transition"
            >
              <FlagIcon className="w-4 h-4" /> I've Arrived
            </button>
          )}

          {role === "worker" && trackingStatus === "arrived" && (
            <button
              disabled={busy}
              onClick={onStart}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-xl transition"
            >
              Start Work
            </button>
          )}

          {role === "worker" && trackingStatus === "in_progress" && (
            <button
              disabled={busy}
              onClick={onRequestCompletion}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-xl transition"
            >
              Mark as Done
            </button>
          )}

          {role === "worker" && trackingStatus === "pending_confirmation" && (
            <span className="text-xs text-amber-600 font-semibold flex items-center gap-1">
              <ClockIcon className="w-4 h-4" /> Waiting for client to confirm
            </span>
          )}

          {role === "worker" && trackingStatus === "completed" && (
            <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
              <ClockIcon className="w-4 h-4" /> Waiting for payment
            </span>
          )}

          {role === "hirer" && trackingStatus === "accepted" && (
            <span className="text-xs text-slate-500 font-semibold flex items-center gap-1">
              <ClockIcon className="w-4 h-4" /> Waiting for worker to head over
            </span>
          )}

          {role === "hirer" && ["on_the_way", "arrived"].includes(trackingStatus) && (
            <span className="text-xs text-blue-600 font-semibold flex items-center gap-1">
              <TruckIcon className="w-4 h-4" /> {trackingStatus === "on_the_way" ? "Worker is on the way" : "Worker has arrived"}
            </span>
          )}

          {role === "hirer" && trackingStatus === "in_progress" && (
            <span className="text-xs text-blue-600 font-semibold flex items-center gap-1">
              <PlayCircleIcon className="w-4 h-4" /> Job in progress
            </span>
          )}

          {role === "hirer" && trackingStatus === "pending_confirmation" && (
            <>
              <button
                disabled={busy}
                onClick={onConfirmCompletion}
                className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-xl transition"
              >
                Confirm Completion
              </button>
              <button
                disabled={busy}
                onClick={() => onReopen?.()}
                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold px-4 py-2 rounded-xl transition"
              >
                Not Done Yet
              </button>
            </>
          )}

          {/* Payment — hirer pays once work is confirmed complete */}
          {role === "hirer" && isAwaitingPayment(trackingStatus) && (
            <PaymentButton
              applicationId={applicationId}
              jobTitle={jobTitle}
              customerName={customerName}
              customerEmail={customerEmail}
              onPaid={onPaid}
            />
          )}
          {role === "worker" && isAwaitingPayment(trackingStatus) && (
            <span className="text-xs text-amber-600 font-semibold flex items-center gap-1">
              <ClockIcon className="w-4 h-4" /> Waiting for the client to pay ({finalCost ? `₹${finalCost}` : "amount pending"})
            </span>
          )}

          {trackingStatus === "payment_completed" && (
            <>
              <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                <CheckCircleIcon className="w-4 h-4" /> Payment completed
              </span>
              <InvoiceButton applicationId={applicationId} customerName={customerName} workerName={workerName} />
              {role === "hirer" && (
                <button
                  disabled={busy}
                  onClick={onClose}
                  className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold px-4 py-2 rounded-xl transition"
                >
                  Close Booking
                </button>
              )}
            </>
          )}

          {trackingStatus === "closed" && (
            <>
              <span className="text-xs text-slate-500 font-semibold flex items-center gap-1">
                <CheckCircleIcon className="w-4 h-4" /> Booking closed
              </span>
              <InvoiceButton applicationId={applicationId} customerName={customerName} workerName={workerName} />
            </>
          )}

          {/* Report issue / cancel — available while the booking is still active */}
          {["accepted", "on_the_way", "arrived", "in_progress", "pending_confirmation"].includes(trackingStatus) && (
            <>
              <button
                disabled={busy}
                onClick={() => setShowDisputePrompt((v) => !v)}
                className="bg-white border border-amber-200 hover:bg-amber-50 text-amber-700 text-xs font-bold px-3 py-2 rounded-xl transition"
              >
                Report Issue
              </button>
              <button
                disabled={busy}
                onClick={() => setShowCancelPrompt((v) => !v)}
                className="bg-white border border-red-200 hover:bg-red-50 text-red-600 text-xs font-bold px-3 py-2 rounded-xl transition"
              >
                Cancel
              </button>
            </>
          )}
        </div>
      )}

      {showDisputePrompt && (
        <div className="flex flex-col gap-2 bg-amber-50 border border-amber-200 rounded-xl p-3">
          <textarea
            value={reasonText}
            onChange={(e) => setReasonText(e.target.value)}
            placeholder="Describe the issue..."
            className="w-full p-2 border border-amber-200 rounded-lg text-xs"
            rows={2}
          />
          <div className="flex gap-2">
            <button
              onClick={submitDispute}
              disabled={busy || !reasonText.trim()}
              className="bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
            >
              Submit
            </button>
            <button
              onClick={() => setShowDisputePrompt(false)}
              className="text-xs font-semibold text-slate-500 px-3 py-1.5"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {showCancelPrompt && (
        <div className="flex flex-col gap-2 bg-red-50 border border-red-200 rounded-xl p-3">
          <textarea
            value={reasonText}
            onChange={(e) => setReasonText(e.target.value)}
            placeholder="Reason for cancelling (optional)..."
            className="w-full p-2 border border-red-200 rounded-lg text-xs"
            rows={2}
          />
          <div className="flex gap-2">
            <button
              onClick={submitCancel}
              disabled={busy}
              className="bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
            >
              Confirm Cancel
            </button>
            <button
              onClick={() => setShowCancelPrompt(false)}
              className="text-xs font-semibold text-slate-500 px-3 py-1.5"
            >
              Back
            </button>
          </div>
        </div>
      )}

      {applicationId && (
        <div className="pt-1">
          <button
            onClick={() => setShowTimeline((v) => !v)}
            className="text-[11px] font-semibold text-slate-400 hover:text-blue-600 transition"
          >
            {showTimeline ? "Hide" : "View"} activity timeline
          </button>
          {showTimeline && (
            <div className="mt-3 bg-white border border-slate-100 rounded-xl p-3">
              <ActivityTimeline applicationId={applicationId} compact />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
