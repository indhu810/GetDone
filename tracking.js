// Central definition of the job execution tracking lifecycle.
// Kept separate from `applications.status` (pending/selected/rejected),
// which only reflects whether the applicant was picked for the job.
//
// Full lifecycle:
//   accepted -> on_the_way -> arrived -> in_progress -> pending_confirmation
//            -> completed -> payment_completed -> closed
// Stop states (shown as a banner instead of a stepper position):
//   cancelled, disputed

export const TRACKING_STAGES = [
  { key: "accepted", label: "Accepted", short: "Accepted" },
  { key: "on_the_way", label: "Worker On The Way", short: "On The Way" },
  { key: "arrived", label: "Worker Arrived", short: "Arrived" },
  { key: "in_progress", label: "Work In Progress", short: "In Progress" },
  { key: "pending_confirmation", label: "Awaiting Confirmation", short: "Confirming" },
  { key: "completed", label: "Work Completed", short: "Completed" },
  { key: "payment_completed", label: "Payment Completed", short: "Paid" },
  { key: "closed", label: "Booking Closed", short: "Closed" },
];

// Terminal "stopped" states shown as a banner instead of a stepper position.
export const STOPPED_STATES = ["cancelled", "disputed"];

export function getStageIndex(trackingStatus) {
  if (!trackingStatus) return -1;
  return TRACKING_STAGES.findIndex((s) => s.key === trackingStatus);
}

export function isStopped(trackingStatus) {
  return STOPPED_STATES.includes(trackingStatus);
}

export function stageLabel(trackingStatus) {
  if (trackingStatus === "cancelled") return "Cancelled";
  if (trackingStatus === "disputed") return "Disputed";
  const stage = TRACKING_STAGES.find((s) => s.key === trackingStatus);
  return stage ? stage.label : "Not Started";
}

// True while a worker's live location is relevant to show on a map.
export function isLiveTrackable(trackingStatus) {
  return ["on_the_way", "arrived", "in_progress"].includes(trackingStatus);
}

// True once the job itself is done and payment can be collected.
export function isAwaitingPayment(trackingStatus) {
  return trackingStatus === "completed";
}

export function isPaid(trackingStatus) {
  return trackingStatus === "payment_completed" || trackingStatus === "closed";
}
