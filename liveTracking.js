import { supabase } from "../supabaseClient";

// Handle returned so the caller can stop sharing later.
let activeWatchId = null;
let activeChannel = null;

/**
 * Worker side: start broadcasting the device's GPS position for a booking.
 * Upserts into `worker_live_locations` (throttled to ~ once every 4s) and
 * relies on Supabase Realtime (table subscribed via `subscribeToWorkerLocation`)
 * to push the update to the hirer's screen.
 */
export function startSharingLocation(applicationId, workerId, { onError, jobId } = {}) {
  if (!navigator.geolocation) {
    onError?.(new Error("Geolocation is not supported on this device."));
    return () => {};
  }

  let lastSent = 0;
  const MIN_INTERVAL_MS = 4000;

  activeWatchId = navigator.geolocation.watchPosition(
    async (pos) => {
      const now = Date.now();
      if (now - lastSent < MIN_INTERVAL_MS) return;
      lastSent = now;

      const { latitude, longitude, accuracy, heading, speed } = pos.coords;

      // 1. Latest-position table (used for the live marker)
      const { error } = await supabase.from("worker_live_locations").upsert(
        {
          application_id: applicationId,
          worker_id: workerId,
          lat: latitude,
          lng: longitude,
          accuracy: accuracy ?? null,
          heading: heading ?? null,
          speed: speed ?? null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "application_id" }
      );
      if (error) onError?.(error);

      // 2. Full history log (used for the traveled polyline + route playback)
      const { error: routeErr } = await supabase.from("worker_routes").insert({
        application_id: applicationId,
        job_id: jobId ?? null,
        worker_id: workerId,
        lat: latitude,
        lng: longitude,
        speed: speed ?? null,
        heading: heading ?? null,
        accuracy: accuracy ?? null,
      });
      if (routeErr) console.error("Failed to log route point:", routeErr);
    },
    (err) => onError?.(err),
    { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
  );

  return stopSharingLocation;
}

export function stopSharingLocation() {
  if (activeWatchId != null && navigator.geolocation) {
    navigator.geolocation.clearWatch(activeWatchId);
    activeWatchId = null;
  }
}

/**
 * Hirer (or worker) side: get the last known location once, then subscribe
 * to live updates. Returns an unsubscribe function.
 */
export async function subscribeToWorkerLocation(applicationId, onUpdate) {
  const { data } = await supabase
    .from("worker_live_locations")
    .select("*")
    .eq("application_id", applicationId)
    .maybeSingle();

  if (data) onUpdate(data);

  activeChannel = supabase
    .channel(`worker-location-${applicationId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "worker_live_locations",
        filter: `application_id=eq.${applicationId}`,
      },
      (payload) => {
        if (payload.new) onUpdate(payload.new);
      }
    )
    .subscribe();

  return () => {
    if (activeChannel) {
      supabase.removeChannel(activeChannel);
      activeChannel = null;
    }
  };
}

/**
 * Fetch the full recorded route (every GPS point) for a booking, ordered
 * oldest -> newest. Used for the traveled polyline and route playback.
 */
export async function getRouteHistory(applicationId) {
  const { data, error } = await supabase
    .from("worker_routes")
    .select("*")
    .eq("application_id", applicationId)
    .order("recorded_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

/**
 * Live-append subscription: calls onPoint(newRow) as each new GPS point
 * is logged. Returns an unsubscribe function.
 */
export function subscribeToRouteHistory(applicationId, onPoint) {
  const channel = supabase
    .channel(`worker-route-${applicationId}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "worker_routes", filter: `application_id=eq.${applicationId}` },
      (payload) => onPoint(payload.new)
    )
    .subscribe();

  return () => supabase.removeChannel(channel);
}

/**
 * Total distance actually traveled along a recorded route (sum of the
 * haversine distance between each consecutive point), in km.
 */
export function totalRouteDistanceKm(points) {
  if (!points || points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += haversineDistanceKm(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng);
  }
  return total;
}

/**
 * Straight-line distance in km (haversine) — used as a quick fallback/ETA
 * hint before the Google Directions API result arrives.
 */
export function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
