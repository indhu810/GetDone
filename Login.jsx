import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { FcGoogle } from "react-icons/fc";
import { supabase } from "../supabaseClient";
import AnimatedLoginHero from "./AnimationLogin";
import { toast } from "react-hot-toast";
import { Capacitor } from "@capacitor/core";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const from = location.state?.from?.pathname || "/";

  const signInWithGoogle = () => {
  toast.error("Google login is disabled.");
};

  const handleLogin = async (e) => {
    e.preventDefault();

    setLoading(true);

    const { data, error } = await supabase.auth.signInWithPassword({
  email,
  password,
});

console.log("DATA:", data);
console.log("ERROR:", error);

    setLoading(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Logged in successfully!");
    navigate(from, { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Left Side Animation — hidden on mobile */}
      <AnimatedLoginHero />

      {/* Right Side — full width on mobile, half on desktop */}
      <div className="w-full md:w-1/2 flex flex-col items-center justify-center px-6 py-10 md:py-0 bg-white min-h-screen md:min-h-0">

        {/* Mobile-only brand header */}
        <div className="md:hidden flex items-center mb-8">
          <img src="/logo.svg" alt="GetDone Logo" className="h-9 w-auto object-contain" />
        </div>

        <div className="w-full max-w-md">

          <h2 className="text-3xl font-extrabold text-slate-900 text-center md:text-left">
            Welcome Back
          </h2>

          <p className="text-slate-500 mt-2 text-center md:text-left">
            Login to continue to GetDone
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <input
              type="email"
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full p-3.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-sm"
              required
            />

            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full p-3.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-sm"
              required
            />

            <div className="flex justify-end -mt-1">
              <Link to="/forgot-password" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-semibold hover:bg-blue-700 transition disabled:opacity-60 cursor-pointer"
            >
              {loading ? "Signing In..." : "Login"}
            </button>
          </form>

          <div className="flex items-center my-6">
            <div className="flex-1 h-px bg-gray-200"></div>
            <span className="px-3 text-xs text-gray-400">OR</span>
            <div className="flex-1 h-px bg-gray-200"></div>
          </div>

          {/* <button
            onClick={signInWithGoogle}
            className="w-full flex items-center justify-center gap-3 border border-slate-300 py-3.5 rounded-xl hover:bg-slate-50 transition cursor-pointer"
          >
            <FcGoogle className="text-xl" />
            Continue with Google
         </button> */}

          <p className="text-center text-sm text-slate-500 mt-6">
            Don't have an account?{" "}
            <Link
              to="/register"
              className="text-blue-600 font-semibold hover:text-blue-700"
            >
              Sign Up
            </Link>
          </p>

          <Link
            to="/"
            className="block text-center text-sm text-gray-400 hover:text-gray-600 mt-4 transition-colors"
          >
            ← Back to Home
          </Link>

        </div>
      </div>
    </div>
  );
}
