import React, { useEffect, useState } from "react";
import { CheckCircleIcon } from "@heroicons/react/24/solid";
import { getStatusHistory } from "../server/Jobserver";
import { stageLabel } from "../lib/tracking";

/**
 * Renders the full audit trail of an application's tracking-stage changes
 * (application_status_history), oldest to newest. Works for the hirer,
 * the worker, and the admin — anyone with SELECT access to that row per RLS.
 *
 * Props:
 *  - applicationId
 *  - compact: smaller text/spacing for embedding inside a card
 */
export default function ActivityTimeline({ applicationId, compact = false }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!applicationId) return;
    let cancelled = false;
    setLoading(true);
    getStatusHistory(applicationId)
      .then((rows) => {
        if (!cancelled) setHistory(rows);
      })
      .catch((err) => {
        console.error("Failed to load activity timeline:", err);
        if (!cancelled) setError("Couldn't load activity history.");
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [applicationId]);

  if (loading) return <div className="text-xs text-slate-400">Loading activity...</div>;
  if (error) return <div className="text-xs text-red-500">{error}</div>;
  if (!history.length) return <div className="text-xs text-slate-400 italic">No activity recorded yet.</div>;

  return (
    <div className={compact ? "space-y-2" : "space-y-3"}>
      {history.map((row, idx) => (
        <div key={row.id} className="flex gap-3">
          <div className="flex flex-col items-center">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1" />
            {idx < history.length - 1 && <div className="w-px flex-1 bg-slate-200 mt-1" />}
          </div>
          <div className="pb-3">
            <p className={`font-semibold text-slate-800 ${compact ? "text-xs" : "text-sm"}`}>
              {stageLabel(row.to_status)}
            </p>
            {row.note && <p className="text-xs text-slate-500 mt-0.5">{row.note}</p>}
            <p className="text-[10px] text-slate-400 mt-0.5">
              {new Date(row.created_at).toLocaleString()}
            </p>
          </div>
        </div>
      ))}
      {history[history.length - 1]?.to_status === "closed" && (
        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 pl-5">
          <CheckCircleIcon className="w-4 h-4" /> Booking fully closed
        </div>
      )}
    </div>
  );
}
