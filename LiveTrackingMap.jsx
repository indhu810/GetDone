import React, { useEffect, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { MapPinIcon, TruckIcon, SignalIcon, SignalSlashIcon } from "@heroicons/react/24/solid";
import { loadGoogleMaps, geocodeAddress } from "../lib/googleMaps";
import {
  startSharingLocation,
  stopSharingLocation,
  subscribeToWorkerLocation,
  haversineDistanceKm,
  getRouteHistory,
  subscribeToRouteHistory,
  totalRouteDistanceKm,
} from "../lib/liveTracking";
import { supabase } from "../supabaseClient";

/**
 * Props:
 *  - applicationId, workerId
 *  - jobId, jobAddress, jobLat, jobLng   (destination; geocoded + cached if missing)
 *  - role: 'worker' | 'hirer'
 *  - trackingStatus: current lifecycle stage (controls whether sharing/viewing is active)
 */
export default function LiveTrackingMap({
  applicationId,
  workerId,
  jobId,
  jobAddress,
  jobLat,
  jobLng,
  role = "hirer",
  trackingStatus,
}) {
  const mapRef = useRef(null);
  const mapObjRef = useRef(null);
  const workerMarkerRef = useRef(null);
  const destMarkerRef = useRef(null);
  const directionsRendererRef = useRef(null);
  const traveledPathRef = useRef(null);
  const routePointsRef = useRef([]);

  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  const [sharing, setSharing] = useState(false);
  const [distanceKm, setDistanceKm] = useState(null);
  const [distanceCoveredKm, setDistanceCoveredKm] = useState(0);
  const [etaText, setEtaText] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const destRef = useRef({ lat: jobLat, lng: jobLng });

  const active = ["on_the_way", "arrived", "in_progress"].includes(trackingStatus);

  // 1. Load the SDK + build the map + resolve the destination coordinate.
  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const maps = await loadGoogleMaps();
        if (cancelled) return;

        let dest = destRef.current;
        if ((!dest.lat || !dest.lng) && jobAddress) {
          try {
            dest = await geocodeAddress(jobAddress);
            destRef.current = dest;
            // Cache it on the job row so we don't geocode again next time.
            if (jobId) {
              supabase.from("jobs").update({ job_lat: dest.lat, job_lng: dest.lng }).eq("id", jobId).then(() => {});
            }
          } catch (e) {
            console.warn(e);
          }
        }

        const center = dest.lat ? dest : { lat: 20.5937, lng: 78.9629 }; // fallback: India centroid
        mapObjRef.current = new maps.Map(mapRef.current, {
          center,
          zoom: dest.lat ? 13 : 4,
          disableDefaultUI: true,
          zoomControl: true,
        });

        if (dest.lat && dest.lng) {
          destMarkerRef.current = new maps.Marker({
            position: dest,
            map: mapObjRef.current,
            label: { text: "Job", color: "#fff", fontSize: "10px", fontWeight: "700" },
            icon: {
              path: maps.SymbolPath.CIRCLE,
              scale: 10,
              fillColor: "#dc2626",
              fillOpacity: 1,
              strokeColor: "#fff",
              strokeWeight: 2,
            },
          });
        }

        directionsRendererRef.current = new maps.DirectionsRenderer({
          map: mapObjRef.current,
          suppressMarkers: true,
          polylineOptions: { strokeColor: "#2563eb", strokeWeight: 4 },
        });

        // Traveled path (actual recorded GPS trail), distinct from the
        // Directions API's suggested route.
        traveledPathRef.current = new maps.Polyline({
          map: mapObjRef.current,
          path: [],
          strokeColor: "#16a34a",
          strokeOpacity: 0.9,
          strokeWeight: 3,
        });

        setReady(true);
      } catch (e) {
        setError(e.message);
      }
    }

    init();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobAddress, jobId]);

  // 2. Subscribe to the worker's live location once the map is ready.
  useEffect(() => {
    if (!ready || !applicationId || !active) return;
    let unsub = () => {};

    subscribeToWorkerLocation(applicationId, (loc) => {
      const maps = window.google.maps;
      const pos = { lat: loc.lat, lng: loc.lng };
      setLastUpdated(loc.updated_at);

      if (!workerMarkerRef.current) {
        workerMarkerRef.current = new maps.Marker({
          position: pos,
          map: mapObjRef.current,
          icon: {
            path: maps.SymbolPath.FORWARD_CLOSED_ARROW,
            scale: 5,
            rotation: loc.heading || 0,
            fillColor: "#2563eb",
            fillOpacity: 1,
            strokeColor: "#fff",
            strokeWeight: 2,
          },
          label: { text: "Worker", color: "#1e3a8a", fontSize: "10px" },
        });
      } else {
        workerMarkerRef.current.setPosition(pos);
      }

      const dest = destRef.current;
      if (dest.lat && dest.lng) {
        setDistanceKm(haversineDistanceKm(pos.lat, pos.lng, dest.lat, dest.lng));

        const svc = new maps.DirectionsService();
        svc.route(
          {
            origin: pos,
            destination: dest,
            travelMode: maps.TravelMode.DRIVING,
          },
          (result, status) => {
            if (status === "OK" && result) {
              directionsRendererRef.current?.setDirections(result);
              const leg = result.routes[0]?.legs[0];
              if (leg) {
                setDistanceKm(leg.distance.value / 1000);
                setEtaText(leg.duration.text);
              }
            }
          }
        );
      }
    }).then((fn) => {
      unsub = fn;
    });

    return () => unsub();
  }, [ready, applicationId, active]);

  // 2b. Traveled route history: load past points, then append new ones live.
  useEffect(() => {
    if (!ready || !applicationId || !active) return;
    let unsub = () => {};
    let cancelled = false;

    const appendPoint = (pt) => {
      routePointsRef.current.push(pt);
      if (traveledPathRef.current) {
        const path = traveledPathRef.current.getPath();
        path.push(new window.google.maps.LatLng(pt.lat, pt.lng));
      }
      setDistanceCoveredKm(totalRouteDistanceKm(routePointsRef.current));
    };

    getRouteHistory(applicationId).then((points) => {
      if (cancelled) return;
      routePointsRef.current = points;
      if (traveledPathRef.current && window.google) {
        traveledPathRef.current.setPath(points.map((p) => ({ lat: p.lat, lng: p.lng })));
      }
      setDistanceCoveredKm(totalRouteDistanceKm(points));
    });

    unsub = subscribeToRouteHistory(applicationId, appendPoint);

    return () => {
      cancelled = true;
      unsub();
    };
  }, [ready, applicationId, active]);

  // 3. Worker-side toggle to start/stop broadcasting their own position.
  const toggleSharing = () => {
    if (sharing) {
      stopSharingLocation();
      setSharing(false);
      toast("Stopped sharing your location.");
    } else {
      startSharingLocation(applicationId, workerId, {
        jobId,
        onError: (e) => toast.error(e.message || "Couldn't access location."),
      });
      setSharing(true);
      toast.success("Sharing your live location.");
    }
  };

  useEffect(() => stopSharingLocation, []); // cleanup on unmount

  if (!active) {
    return (
      <div className="text-xs text-slate-400 italic">
        Live map appears once the worker is on the way.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {error ? (
        <div className="text-xs text-red-500 bg-red-50 border border-red-200 rounded-lg p-3">
          {error}
        </div>
      ) : (
        <>
          <div ref={mapRef} className="w-full h-64 rounded-xl border border-slate-200 overflow-hidden bg-slate-100" />
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            {distanceKm != null && (
              <span className="flex items-center gap-1 font-semibold">
                <MapPinIcon className="w-4 h-4 text-red-500" /> {distanceKm.toFixed(1)} km away
              </span>
            )}
            {distanceCoveredKm > 0 && (
              <span className="flex items-center gap-1 font-semibold text-emerald-600">
                <TruckIcon className="w-4 h-4" /> {distanceCoveredKm.toFixed(1)} km traveled
              </span>
            )}
            {etaText && (
              <span className="flex items-center gap-1 font-semibold">
                <TruckIcon className="w-4 h-4 text-blue-600" /> ETA {etaText}
              </span>
            )}
            {lastUpdated && (
              <span className="text-slate-400">Updated {new Date(lastUpdated).toLocaleTimeString()}</span>
            )}
          </div>
          {role === "worker" && (
            <button
              onClick={toggleSharing}
              className={`flex items-center gap-2 text-xs font-semibold px-3 py-2 rounded-lg transition ${
                sharing ? "bg-red-50 text-red-600 border border-red-200" : "bg-blue-600 text-white hover:bg-blue-700"
              }`}
            >
              {sharing ? <SignalSlashIcon className="w-4 h-4" /> : <SignalIcon className="w-4 h-4" />}
              {sharing ? "Stop Sharing Location" : "Share My Live Location"}
            </button>
          )}
        </>
      )}
    </div>
  );
}
