import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../supabaseClient";
import { toast } from "react-hot-toast";
import AnimatedLoginHero from "./AnimationLogin";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);

    if (error) {
      toast.error(error.message);
      return;
    }
    setSent(true);
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <AnimatedLoginHero />

      <div className="w-full md:w-1/2 flex flex-col items-center justify-center px-6 py-10 md:py-0 bg-white min-h-screen md:min-h-0">
        <div className="md:hidden flex items-center mb-8">
          <img src="/logo.svg" alt="GetDone Logo" className="h-9 w-auto object-contain" />
        </div>

        <div className="w-full max-w-md">
          {sent ? (
            <>
              <h2 className="text-3xl font-extrabold text-slate-900 text-center md:text-left">
                Check Your Email
              </h2>
              <p className="text-slate-500 mt-2 text-center md:text-left">
                If an account exists for <span className="font-semibold text-slate-700">{email}</span>, we've
                sent a link to reset your password. It may take a minute to arrive — check spam too.
              </p>
              <Link
                to="/login"
                className="block text-center w-full bg-blue-600 text-white py-3.5 rounded-xl font-semibold hover:bg-blue-700 transition mt-6"
              >
                Back to Login
              </Link>
            </>
          ) : (
            <>
              <h2 className="text-3xl font-extrabold text-slate-900 text-center md:text-left">
                Reset Your Password
              </h2>
              <p className="text-slate-500 mt-2 text-center md:text-left">
                Enter your account email and we'll send you a reset link.
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <input
                  type="email"
                  placeholder="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full p-3.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                  required
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-semibold hover:bg-blue-700 transition disabled:opacity-60 cursor-pointer"
                >
                  {loading ? "Sending..." : "Send Reset Link"}
                </button>
              </form>
            </>
          )}

          <Link
            to="/login"
            className="block text-center text-sm text-gray-400 hover:text-gray-600 mt-4 transition-colors"
          >
            ← Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}
