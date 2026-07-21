import React, { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/Usercontext";
import { supabase } from "../supabaseClient";

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [banned, setBanned] = useState(false);
  const [checkingBan, setCheckingBan] = useState(true);

  useEffect(() => {
    if (!user) {
      setCheckingBan(false);
      return;
    }
    supabase
      .from("profiles")
      .select("is_banned")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => setBanned(!!data?.is_banned))
      .catch(() => setBanned(false))
      .finally(() => setCheckingBan(false));
  }, [user]);

  if (loading || (user && checkingBan)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-slate-500 text-lg font-medium animate-pulse">
          Loading...
        </div>
      </div>
    );
  }

  if (!user) {
    // Redirect to login page, but save the current location they were trying to access
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (banned) {
    supabase.auth.signOut();
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-6 text-center">
        <p className="text-red-600 font-semibold">
          Your account has been suspended. Contact support if you think this is a mistake.
        </p>
      </div>
    );
  }

  return children;
}
