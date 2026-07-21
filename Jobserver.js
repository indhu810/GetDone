import { supabase } from "../lib/supabase";

export async function getJobs() {
  const { data: jobs, error } = await supabase
    .from("jobs")
    .select("*");

  if (error) {
    throw error;
  }
console.log(jobs)
  return jobs;
}
 export  async function fetchJob(id) {
    const { data, error } = await supabase
      .from("jobs")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      throw error;
    } 
    return data;
  }
 export  async function postJob(jobData) {
  const { data, error } = await supabase
  .from('jobs')
  .insert([jobData])
  .select()
    if (error) {
      throw error;
    } 
    return data;
  }

// export async function getApplications() {
//   const {
//     data: { user },
//   } = await supabase.auth.getUser();

//   const { data, error } = await supabase
//     .from("applications")
//     .select(`
//       *,
//       jobs(*)
//     `)
//     .eq("worker_id", user.id);

//   if (error) {
//     throw error;
//   }

//   return data;
// }
export async function getApplications(profileId) {
  console.log("getApplications called with profileId:", profileId);

  // Step 1: fetch the user's applications
  const { data: apps, error: appsErr } = await supabase
    .from("applications")
    .select("*")
    .eq("user_id", profileId);

  if (appsErr) {
    console.error("Error in getApplications (applications):", appsErr);
    throw appsErr;
  }

  if (!apps || apps.length === 0) {
    console.log("No applications found for user:", profileId);
    return [];
  }

  // Step 2: fetch the related jobs separately
  const jobIds = [...new Set(apps.map((a) => a.job_id).filter(Boolean))];
  const { data: jobs, error: jobsErr } = await supabase
    .from("jobs")
    .select("*")
    .in("id", jobIds);

  if (jobsErr) {
    console.error("Error fetching jobs for applications:", jobsErr);
    // Return apps without job data rather than failing entirely
    return apps.map((a) => ({ ...a, jobs: null }));
  }

  // Step 3: merge jobs into applications
  const jobMap = Object.fromEntries((jobs || []).map((j) => [j.id, j]));
  const merged = apps.map((a) => ({ ...a, jobs: jobMap[a.job_id] || null }));

  console.log("getApplications merged result:", merged);
  return merged;
}

// --- SAVED JOBS FUNCTIONS ---

// Toggle Save/Unsave
export async function toggleSaveJob(userId, jobId) {
  // Check if it already exists
  const { data: existing, error: checkError } = await supabase
    .from("saved_jobs")
    .select("id")
    .eq("user_id", userId)
    .eq("job_id", jobId)
    .maybeSingle();

  if (checkError) throw checkError;

  if (existing) {
    // Unsave (delete)
    const { error: deleteError } = await supabase
      .from("saved_jobs")
      .delete()
      .eq("id", existing.id);
    if (deleteError) throw deleteError;
    return { status: "unsaved" };
  } else {
    // Save (insert)
    const { error: insertError } = await supabase
      .from("saved_jobs")
      .insert([{ user_id: userId, job_id: jobId }]);
    if (insertError) throw insertError;
    return { status: "saved" };
  }
}

// Get array of saved job IDs for a user
export async function getSavedJobIds(userId) {
  if (!userId) return [];
  const { data, error } = await supabase
    .from("saved_jobs")
    .select("job_id")
    .eq("user_id", userId);

  if (error) throw error;
  return data.map((item) => item.job_id);
}

// Get full job details for saved jobs
export async function getSavedJobs(userId) {
  if (!userId) return [];
  
  // 1. Fetch saved job records
  const { data: saved, error: savedErr } = await supabase
    .from("saved_jobs")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (savedErr) throw savedErr;
  if (!saved || saved.length === 0) return [];

  // 2. Fetch the actual job details
  const jobIds = saved.map((s) => s.job_id);
  const { data: jobs, error: jobsErr } = await supabase
    .from("jobs")
    .select("*")
    .in("id", jobIds);

  if (jobsErr) throw jobsErr;

  // 3. Return jobs in the order they were saved
  const jobMap = Object.fromEntries(jobs.map((j) => [j.id, j]));
  const result = saved.map((s) => jobMap[s.job_id]).filter(Boolean);
  
  return result;
}

// -----------------------------
// Ratings helpers
// -----------------------------

export async function createRating({ job_id, worker_id, hirer_id, rating, review }) {
  // Prevent duplicate rating by same hirer for the same job
  const { data: existing, error: existErr } = await supabase
    .from("ratings")
    .select("*")
    .eq("job_id", job_id)
    .eq("hirer_id", hirer_id)
    .maybeSingle();
  if (existErr) throw existErr;
  if (existing) return existing;
  // Validate the hirer owns this job
  const { data: job, error: jobErr } = await supabase.from("jobs").select("id, status, user_id").eq("id", job_id).maybeSingle();
  if (jobErr) throw jobErr;
  if (!job) throw new Error("Job not found");
  // Only the job owner (hirer) can rate
  if (job.user_id !== hirer_id) throw new Error("Only the hirer can rate this job.");

  // Verify the application exists, was selected, and the tracking process shows completion
  const { data: app, error: appErr } = await supabase
    .from("applications")
    .select("*")
    .eq("job_id", job_id)
    .eq("user_id", worker_id)
    .maybeSingle();
  if (appErr) throw appErr;
  if (!app || app.status !== "selected") throw new Error("Worker must have been selected for this job before rating.");
  if (app.tracking_status !== "completed") throw new Error("The job must be marked completed before rating.");

  const payload = { job_id, worker_id, hirer_id, rating, review };
  const { data, error } = await supabase.from("ratings").insert([payload]).select();
  if (error) throw error;

  const created = data?.[0] || null;

  // Recalculate average and count for the worker and store on profiles table for quick reads
  try {
    const { data: agg, error: aggErr } = await supabase
      .from("ratings")
      .select("rating")
      .eq("worker_id", worker_id);
    if (!aggErr) {
      const ratings = (agg || []).map((r) => Number(r.rating) || 0);
      const count = ratings.length;
      const avg = count ? Number((ratings.reduce((s, v) => s + v, 0) / count).toFixed(2)) : null;
      // update profiles table
      const updatePayload = {};
      if (avg !== null) updatePayload.rating = avg;
      updatePayload.reviews_count = count;
      await supabase.from("profiles").update(updatePayload).eq("id", worker_id);
    }
  } catch (err) {
    console.error("Failed to update profile aggregates after rating:", err);
  }

  return created;
}

export async function getRatingsForWorker(workerId) {
  if (!workerId) return [];
  const { data, error } = await supabase
    .from("ratings")
    .select("id, job_id, hirer_id, rating, review, created_at")
    .eq("worker_id", workerId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getRatingsSummaryForWorkers(workerIds = []) {
  if (!workerIds || workerIds.length === 0) return {};
  const { data, error } = await supabase
    .from("ratings")
    .select("worker_id, rating")
    .in("worker_id", workerIds);
  if (error) throw error;

  // compute avg and count per worker
  const map = {};
  (data || []).forEach((r) => {
    const id = r.worker_id;
    if (!map[id]) map[id] = { sum: 0, count: 0 };
    map[id].sum += Number(r.rating) || 0;
    map[id].count += 1;
  });

  const out = {};
  Object.entries(map).forEach(([id, v]) => {
    out[id] = { avg: v.count ? Number((v.sum / v.count).toFixed(2)) : 0, count: v.count };
  });
  return out;
}

export async function getRatingByJobAndHirer(jobId, hirerId) {
  const { data, error } = await supabase
    .from("ratings")
    .select("*")
    .eq("job_id", jobId)
    .eq("hirer_id", hirerId)
    .maybeSingle();
  if (error) throw error;
  return data || null;
}

// -----------------------------
// Tracking Process (Job Execution Lifecycle)
// -----------------------------
// applications.status  = review outcome: pending | selected | rejected
// applications.tracking_status = execution stage, only meaningful once selected:
//   accepted -> on_the_way -> arrived -> in_progress -> pending_confirmation
//            -> completed -> payment_completed -> closed
//   accepted | on_the_way | arrived | in_progress -> cancelled
//   in_progress | pending_confirmation -> disputed
//   disputed -> completed | cancelled

const ALLOWED_TRANSITIONS = {
  accepted: ["on_the_way", "in_progress", "cancelled"],
  on_the_way: ["arrived", "cancelled"],
  arrived: ["in_progress", "cancelled"],
  in_progress: ["pending_confirmation", "cancelled", "disputed"],
  pending_confirmation: ["completed", "in_progress", "disputed"],
  disputed: ["completed", "cancelled"],
  completed: ["payment_completed"],
  payment_completed: ["closed"],
};

async function recordStatusHistory({ application_id, job_id, from_status, to_status, changed_by, note }) {
  try {
    await supabase.from("application_status_history").insert([
      { application_id, job_id, from_status: from_status || null, to_status, changed_by, note: note || null },
    ]);
  } catch (err) {
    console.error("Failed to record status history:", err);
  }
}

async function notifyUser(userId, title, messageText, type, referenceId) {
  try {
    await supabase.from("notifications").insert([
      {
        user_id: userId,
        title,
        message: messageText,
        type,
        reference_id: referenceId != null ? String(referenceId) : null,
        is_read: false,
      },
    ]);
  } catch (err) {
    console.error("Failed to notify user:", err);
  }
}

async function transitionApplication(applicationId, toStatus, actorId, { note, extraFields } = {}) {
  const { data: app, error: fetchErr } = await supabase
    .from("applications")
    .select("id, job_id, user_id, status, tracking_status")
    .eq("id", applicationId)
    .maybeSingle();
  if (fetchErr) throw fetchErr;
  if (!app) throw new Error("Application not found.");

  const from = app.tracking_status;

  if (from) {
    const allowed = ALLOWED_TRANSITIONS[from] || [];
    if (!allowed.includes(toStatus)) {
      throw new Error(`Cannot move from "${from}" to "${toStatus}".`);
    }
  } else if (toStatus !== "accepted") {
    throw new Error("The application must be accepted before tracking can begin.");
  }

  const update = { tracking_status: toStatus, ...(extraFields || {}) };
  const { data, error } = await supabase
    .from("applications")
    .update(update)
    .eq("id", applicationId)
    .select()
    .single();
  if (error) throw error;

  await recordStatusHistory({
    application_id: applicationId,
    job_id: app.job_id,
    from_status: from,
    to_status: toStatus,
    changed_by: actorId,
    note,
  });

  return data;
}

// Kick off tracking right after an employer accepts an applicant.
export async function beginTracking(applicationId, hirerId, workerId, jobTitle) {
  const updated = await transitionApplication(applicationId, "accepted", hirerId, {
    extraFields: { accepted_at: new Date().toISOString() },
    note: "Applicant accepted; ready to start work.",
  });
  await notifyUser(
    workerId,
    "You're Hired!",
    `You've been accepted for "${jobTitle}". Start the job whenever you're ready.`,
    "booking",
    updated.job_id
  );
  return updated;
}

// Worker marks that they've begun the work. Optionally captures a
// one-time GPS check-in (lat/lng) at the moment work starts, so the
// employer can see where the worker was when they began.
export async function startWork(applicationId, workerId, hirerId, jobTitle, checkin) {
  const extraFields = { started_at: new Date().toISOString() };
  if (checkin && typeof checkin.lat === "number" && typeof checkin.lng === "number") {
    extraFields.checkin_lat = checkin.lat;
    extraFields.checkin_lng = checkin.lng;
    extraFields.checkin_accuracy = checkin.accuracy ?? null;
  }
  const updated = await transitionApplication(applicationId, "in_progress", workerId, {
    extraFields,
    note: checkin ? "Worker started the job (checked in with location)." : "Worker started the job.",
  });
  await notifyUser(hirerId, "Job Started", `Work on "${jobTitle}" has begun.`, "booking", updated.job_id);
  return updated;
}

// Worker sets off towards the job location. Kicks off live GPS sharing
// on the client (see lib/liveTracking.js) — this just flips the stage.
export async function markOnTheWay(applicationId, workerId, hirerId, jobTitle) {
  const updated = await transitionApplication(applicationId, "on_the_way", workerId, {
    extraFields: { on_the_way_at: new Date().toISOString() },
    note: "Worker is on the way.",
  });
  await notifyUser(hirerId, "Worker On The Way", `Your worker for "${jobTitle}" is on the way.`, "booking", updated.job_id);
  return updated;
}

// Worker confirms arrival, with an optional one-time GPS snapshot.
export async function markArrived(applicationId, workerId, hirerId, jobTitle, checkin) {
  const extraFields = { arrived_at: new Date().toISOString() };
  if (checkin && typeof checkin.lat === "number" && typeof checkin.lng === "number") {
    extraFields.arrived_lat = checkin.lat;
    extraFields.arrived_lng = checkin.lng;
  }
  const updated = await transitionApplication(applicationId, "arrived", workerId, {
    extraFields,
    note: "Worker has arrived at the location.",
  });
  await notifyUser(hirerId, "Worker Arrived", `Your worker for "${jobTitle}" has arrived.`, "booking", updated.job_id);
  return updated;
}

// Worker requests sign-off once the job is done.
export async function requestCompletion(applicationId, workerId, hirerId, jobTitle) {
  const updated = await transitionApplication(applicationId, "pending_confirmation", workerId, {
    extraFields: { completion_requested_at: new Date().toISOString() },
    note: "Worker marked the job as done, awaiting client confirmation.",
  });
  await notifyUser(
    hirerId,
    "Confirm Job Completion",
    `The worker marked "${jobTitle}" as done. Please confirm to close it out.`,
    "booking",
    updated.job_id
  );
  return updated;
}

// Hirer confirms the work is truly finished.
export async function confirmCompletion(applicationId, hirerId, workerId, jobTitle) {
  const updated = await transitionApplication(applicationId, "completed", hirerId, {
    extraFields: { completed_at: new Date().toISOString() },
    note: "Client confirmed completion.",
  });
  await notifyUser(
    workerId,
    "Job Completed",
    `"${jobTitle}" was confirmed complete. The client can now rate you.`,
    "booking",
    updated.job_id
  );
  return updated;
}

// Called after the Edge Function verifies a successful Razorpay payment.
// Moves the booking to payment_completed and stamps the final cost.
export async function markPaymentCompleted(applicationId, hirerId, workerId, jobTitle, finalCost) {
  const updated = await transitionApplication(applicationId, "payment_completed", hirerId, {
    extraFields: { payment_status: "paid", final_cost: finalCost ?? null },
    note: "Payment completed.",
  });
  await notifyUser(workerId, "Payment Received", `Payment for "${jobTitle}" was completed.`, "payment", updated.job_id);
  return updated;
}

// Final step: hirer (or an auto-close job) marks the booking fully closed.
export async function closeBooking(applicationId, hirerId, workerId, jobTitle) {
  const updated = await transitionApplication(applicationId, "closed", hirerId, {
    extraFields: { closed_at: new Date().toISOString() },
    note: "Booking closed.",
  });
  await notifyUser(workerId, "Booking Closed", `"${jobTitle}" is now closed. Thanks for your work!`, "booking", updated.job_id);
  return updated;
}

// Hirer sets/edits the final cost before paying (defaults to bid/salary if skipped).
export async function setFinalCost(applicationId, hirerId, amount) {
  const { data: app, error: fetchErr } = await supabase
    .from("applications")
    .select("id, job_id, jobs(user_id)")
    .eq("id", applicationId)
    .maybeSingle();
  if (fetchErr) throw fetchErr;
  if (!app) throw new Error("Booking not found.");
  if (app.jobs.user_id !== hirerId) throw new Error("Not authorized.");

  const { data, error } = await supabase
    .from("applications")
    .update({ final_cost: amount })
    .eq("id", applicationId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// Fetch payment history for the current signed-in user (as payer or payee).
export async function getPayments(userId) {
  const { data, error } = await supabase
    .from("payments")
    .select("*, applications(id, job_id, jobs(title, location))")
    .or(`payer_id.eq.${userId},payee_id.eq.${userId}`)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getPaymentForApplication(applicationId) {
  const { data, error } = await supabase
    .from("payments")
    .select("*")
    .eq("application_id", applicationId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

// Send it back to in-progress if the hirer isn't satisfied yet.
export async function reopenWork(applicationId, hirerId, workerId, jobTitle, note) {
  const updated = await transitionApplication(applicationId, "in_progress", hirerId, {
    note: note ? `Sent back to in-progress: ${note}` : "Sent back to in-progress.",
  });
  await notifyUser(
    workerId,
    "More Work Needed",
    `The client sent "${jobTitle}" back to in-progress.${note ? ` Note: ${note}` : ""}`,
    "booking",
    updated.job_id
  );
  return updated;
}

// Either party raises a dispute.
export async function raiseDispute(applicationId, actorId, otherPartyId, jobTitle, reason) {
  const updated = await transitionApplication(applicationId, "disputed", actorId, {
    extraFields: { dispute_reason: reason || null },
    note: reason ? `Dispute raised: ${reason}` : "Dispute raised.",
  });
  await notifyUser(
    otherPartyId,
    "Dispute Raised",
    `A dispute was raised on "${jobTitle}".${reason ? ` Reason: ${reason}` : ""}`,
    "booking",
    updated.job_id
  );
  return updated;
}

// Either party cancels before completion.
export async function cancelTracking(applicationId, actorId, otherPartyId, jobTitle, reason) {
  const updated = await transitionApplication(applicationId, "cancelled", actorId, {
    extraFields: { cancelled_at: new Date().toISOString(), cancelled_by: actorId, cancel_reason: reason || null },
    note: reason ? `Cancelled: ${reason}` : "Cancelled.",
  });
  await notifyUser(
    otherPartyId,
    "Booking Cancelled",
    `"${jobTitle}" was cancelled.${reason ? ` Reason: ${reason}` : ""}`,
    "booking",
    updated.job_id
  );
  return updated;
}

export async function getStatusHistory(applicationId) {
  if (!applicationId) return [];
  const { data, error } = await supabase
    .from("application_status_history")
    .select("*")
    .eq("application_id", applicationId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data || [];
}
