import React, { useState, useEffect } from "react";
import { toast } from "react-hot-toast";
import { createRating, getRatingByJobAndHirer } from "../server/Jobserver";

export default function RatingForm({ jobId, workerId, hirerId, onSaved }) {
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [existing, setExisting] = useState(null);

  useEffect(() => {
    let mounted = true;
    async function check() {
      try {
        const res = await getRatingByJobAndHirer(jobId, hirerId);
        if (!mounted) return;
        if (res) {
          setExisting(res);
          setRating(res.rating || 5);
          setReview(res.review || "");
        }
      } catch (err) {
        console.error("Error checking existing rating:", err);
      }
    }
    if (jobId && hirerId) check();
    return () => (mounted = false);
  }, [jobId, hirerId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!jobId || !workerId || !hirerId) return toast.error("Missing context for rating.");
    if (rating < 1 || rating > 5) return toast.error("Rating must be between 1 and 5.");
    setSubmitting(true);
    try {
      // prevent duplicate via check on server helper; frontend double-check too
      if (existing) {
        toast.error("You have already rated this worker for this job.");
        setSubmitting(false);
        return;
      }
      const created = await createRating({ job_id: jobId, worker_id: workerId, hirer_id: hirerId, rating, review });
      if (created) {
        toast.success("Rating submitted");
        setExisting(created);
        if (onSaved) onSaved(created);
      } else {
        toast.error("Failed to save rating.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error submitting rating.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <div className="flex items-center gap-2">
        {[1,2,3,4,5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setRating(n)}
            className={`px-2 py-1 rounded ${n <= rating ? 'bg-yellow-400 text-white' : 'bg-slate-100 text-slate-600'}`}>
            {n} ★
          </button>
        ))}
        <span className="text-sm text-slate-500 ml-2">{rating} / 5</span>
      </div>

      <textarea
        value={review}
        onChange={(e) => setReview(e.target.value)}
        placeholder="Optional review (helpful feedback for the worker)"
        className="w-full p-2 border rounded-md text-sm"
        rows={3}
      />

      <div className="flex gap-2">
        <button disabled={submitting || existing} className="bg-blue-600 text-white px-4 py-2 rounded-md font-bold">{submitting ? 'Saving...' : (existing ? 'Rated' : 'Submit Rating')}</button>
      </div>
    </form>
  );
}
