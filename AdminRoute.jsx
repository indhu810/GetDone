import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/Usercontext";
import { getMyRole } from "../lib/admin";

export default function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  const [checking, setChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      setChecking(false);
      return;
    }
    getMyRole(user.id)
      .then((role) => setIsAdmin(role?.role === "admin"))
      .catch(() => setIsAdmin(false))
      .finally(() => setChecking(false));
  }, [user, loading]);

  if (loading || checking) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-slate-500 text-lg font-medium animate-pulse">Loading...</div>
      </div>
    );
  }

  if (!user || !isAdmin) return <Navigate to="/" replace />;

  return children;
}
