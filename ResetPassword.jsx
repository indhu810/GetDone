import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import { toast } from "react-hot-toast";
import AnimatedLoginHero from "./AnimationLogin";

/**
 * Landing page for the link sent by supabase.auth.resetPasswordForEmail().
 * Supabase redirects here with a recovery session already established
 * (via the URL hash, handled automatically by the JS client) — we just
 * need to listen for the PASSWORD_RECOVERY auth event, then let the user
 * set a new password with auth.updateUser().
 */
export default function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });

    // If the recovery session was already established before this
    // listener attached, the current session is still valid to use.
    supabase.auth.getSession().then(({ data }) => {
      if (data?.session) setReady(true);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) return toast.error("Password must be at least 6 characters.");
    if (password !== confirmPassword) return toast.error("Passwords don't match.");

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password updated! Please log in.");
    await supabase.auth.signOut();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <AnimatedLoginHero />

      <div className="w-full md:w-1/2 flex flex-col items-center justify-center px-6 py-10 md:py-0 bg-white min-h-screen md:min-h-0">
        <div className="md:hidden flex items-center mb-8">
          <img src="/logo.svg" alt="GetDone Logo" className="h-9 w-auto object-contain" />
        </div>

        <div className="w-full max-w-md">
          <h2 className="text-3xl font-extrabold text-slate-900 text-center md:text-left">
            Set a New Password
          </h2>

          {!ready ? (
            <p className="text-slate-500 mt-4 text-center md:text-left">
              Verifying your reset link... if this doesn't update in a few seconds, the link may have expired —
              request a new one from the{" "}
              <span className="text-blue-600 font-semibold cursor-pointer" onClick={() => navigate("/forgot-password")}>
                forgot password
              </span>{" "}
              page.
            </p>
          ) : (
            <>
              <p className="text-slate-500 mt-2 text-center md:text-left">
                Choose a new password for your account.
              </p>
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <input
                  type="password"
                  placeholder="New Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full p-3.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                  required
                  minLength={6}
                />
                <input
                  type="password"
                  placeholder="Confirm New Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full p-3.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                  required
                  minLength={6}
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-semibold hover:bg-blue-700 transition disabled:opacity-60 cursor-pointer"
                >
                  {loading ? "Updating..." : "Update Password"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
