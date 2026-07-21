import React, { useEffect, useRef, useState, useCallback } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { supabase } from "../supabaseClient";
import { useNavigate } from "react-router-dom";
import { FcGoogle } from "react-icons/fc";
import { toast } from "react-hot-toast";
import { Capacitor } from "@capacitor/core";
/* ---------------------------------------------------------
   Left panel: ambient canvas animation
   - orbiting glowing particles
   - slow flowing curved lines
   - soft pulsing core glow
   - pauses on tab blur, on resize-to-zero-width, and respects
     prefers-reduced-motion
--------------------------------------------------------- */
function AmbientCanvas() {
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const stateRef = useRef({
    width: 0,
    height: 0,
    dpr: 1,
    particles: [],
    lines: [],
    running: false,
    reducedMotion: false,
  });

  const draw = useCallback((time) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const s = stateRef.current;
    const { width, height } = s;
    if (width === 0 || height === 0) return;

    const cx = width * 0.5;
    const cy = height * 0.46;

    ctx.clearRect(0, 0, width, height);

    // soft radial glow behind everything
    const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * 0.55);
    coreGrad.addColorStop(0, "rgba(99,102,241,0.16)");
    coreGrad.addColorStop(0.35, "rgba(59,130,246,0.08)");
    coreGrad.addColorStop(1, "rgba(15,23,42,0)");
    ctx.fillStyle = coreGrad;
    ctx.fillRect(0, 0, width, height);

    // pulsing core ring
    const corePulse = 0.5 + 0.5 * Math.sin(time * 0.0006);
    ctx.beginPath();
    ctx.arc(cx, cy, 64 + corePulse * 10, 0, Math.PI * 2);
    const ringGrad = ctx.createLinearGradient(cx - 64, cy, cx + 64, cy);
    ringGrad.addColorStop(0, `rgba(96,165,250,${0.18 + corePulse * 0.1})`);
    ringGrad.addColorStop(1, `rgba(167,139,250,${0.18 + corePulse * 0.1})`);
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = 1;
    ctx.stroke();

    // flowing curved lines
    s.lines.forEach((line) => {
      ctx.beginPath();
      const step = 8;
      for (let x = 0; x <= width; x += step) {
        const y =
          line.baseY +
          Math.sin(x * line.freq + time * line.speed + line.phase) * line.amplitude +
          Math.sin(x * line.freq * 2.3 + time * line.speed * 0.6) * (line.amplitude * 0.25);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = line.color;
      ctx.lineWidth = line.width;
      ctx.stroke();
    });

    // orbiting particles
    s.particles.forEach((p) => {
      p.angle += p.speed;
      const pulse = 0.5 + 0.5 * Math.sin(time * p.pulseSpeed + p.phase);
      const x = cx + Math.cos(p.angle) * p.radius;
      const y = cy + Math.sin(p.angle) * p.radius * 0.62;
      const r = p.size * (0.65 + pulse * 0.6);
      const alpha = 0.18 + pulse * 0.42;
      const color = p.hue === "blue" ? `96,165,250` : `167,139,250`;

      ctx.beginPath();
      ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
      glow.addColorStop(0, `rgba(${color},${alpha * 0.55})`);
      glow.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = glow;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${color},${alpha + 0.25})`;
      ctx.fill();
    });
  }, []);

  const loop = useCallback(
    (time) => {
      const s = stateRef.current;
      if (!s.running) return;
      draw(time);
      rafRef.current = requestAnimationFrame(loop);
    },
    [draw]
  );

  const start = useCallback(() => {
    const s = stateRef.current;
    if (s.running || s.reducedMotion || s.width === 0) return;
    s.running = true;
    rafRef.current = requestAnimationFrame(loop);
  }, [loop]);

  const stop = useCallback(() => {
    const s = stateRef.current;
    s.running = false;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }, []);

  const handleResize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const s = stateRef.current;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    s.width = rect.width;
    s.height = rect.height;
    s.dpr = dpr;
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (rect.width === 0) {
      stop();
    } else if (!s.reducedMotion) {
      start();
    } else {
      draw(performance.now());
    }
  }, [start, stop, draw]);

  useEffect(() => {
    const s = stateRef.current;
    s.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // particles: kept modest for low-end devices
    const PARTICLE_COUNT = 46;
    s.particles = Array.from({ length: PARTICLE_COUNT }, () => ({
      angle: Math.random() * Math.PI * 2,
      radius: 70 + Math.random() * 230,
      speed: (0.00018 + Math.random() * 0.00045) * (Math.random() < 0.5 ? 1 : -1),
      size: 1 + Math.random() * 1.8,
      hue: Math.random() < 0.5 ? "blue" : "purple",
      phase: Math.random() * Math.PI * 2,
      pulseSpeed: 0.0009 + Math.random() * 0.0014,
    }));

    const lineFractions = [0.28, 0.52, 0.74];
    s.lines = [
      { amplitude: 26, freq: 0.0042, speed: 0.00035, phase: 0.4, width: 1, color: "rgba(96,165,250,0.16)" },
      { amplitude: 34, freq: 0.0032, speed: -0.0003, phase: 1.8, width: 1, color: "rgba(139,92,246,0.14)" },
      { amplitude: 22, freq: 0.005, speed: 0.00028, phase: 3.1, width: 1, color: "rgba(96,165,250,0.1)" },
    ];

    handleResize();
    // place lines proportionally once real height is known
    const canvas = canvasRef.current;
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      s.lines = s.lines.map((l, i) => ({ ...l, baseY: lineFractions[i] * rect.height }));
    }

    if (!s.reducedMotion) start();
    else draw(performance.now());

    const onVisibility = () => {
      if (document.hidden) stop();
      else handleResize();
    };
    window.addEventListener("resize", handleResize);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stop();
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />;
}

/* ---------------------------------------------------------
   Reusable form input
--------------------------------------------------------- */
function FormField({ id, label, type = "text", value, onChange, error, autoComplete, showToggle, onToggle, visible }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={id}
          type={showToggle ? (visible ? "text" : "password") : type}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-shadow duration-150 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 ${
            error ? "border-red-400" : "border-slate-200"
          } ${showToggle ? "pr-10" : ""}`}
        />
        {showToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-label={visible ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 rounded-r-xl"
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs text-red-500">
          {error}
        </p>
      )}
    </div>
  );
}

/* ---------------------------------------------------------
   Main page
--------------------------------------------------------- */
export default function GetDoneSignup() {
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [status, setStatus] = useState("idle"); // idle | loading | success
  const navigate = useNavigate();

  useEffect(() => {
    const createProfile = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

    if (!user) return;

    const { data: existing } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", user.id)
      .maybeSingle();

    if (!existing) {
      // Insert only basic profile fields; do not assume additional
      // columns like `completion_rate` or `profile_completed` exist.
      await supabase.from("profiles").insert({
        id: user.id,
        email: user.email,
        full_name: user.user_metadata?.full_name || form.name,
        role: "worker",
        // do not set a default rating here
        jobs_posted: 0,
      });
    }
  };

  if (status === "success") {
    createProfile();
  }
}, [status]);
  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = "Enter a valid email address.";
    if (form.password.length < 8) next.password = "Use at least 8 characters.";
    if (form.confirm !== form.password) next.confirm = "Passwords don't match.";
    return next;
  };

 const handleSubmit = async (e) => {
  e.preventDefault();

  const next = validate();
  setErrors(next);

  if (Object.keys(next).length > 0) return;

  try {
    setStatus("loading");

    const { data, error } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        data: {
          full_name: form.name,
          // avatar_url omitted to avoid requiring the column in remote schema
        },
      },
    });
   console.log("Signup data:", data);
console.log("Session:", data.session);
console.log("User:", data.user);
    if (error) throw error;

    setStatus("success");
    
  setTimeout(() => {
    navigate("/");
  }, 2000);
  } catch (error) {
    toast.error(error.message);
    setStatus("idle");
  }
};
  return (
    <div className="flex h-screen w-full overflow-hidden bg-white" style={{ fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');`}</style>

      {/* LEFT — brand / animation, hidden on small screens */}
      <div className="relative hidden w-[55%] flex-col justify-center overflow-hidden bg-[#0F172A] lg:flex">
        <AmbientCanvas />

        <div className="relative z-10 mx-auto max-w-md px-12 text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-300/80">
            Get Done
          </span>

          <h1 className="mt-5 text-5xl font-semibold leading-[1.1] tracking-tight text-white">
            Start Your{" "}
            <span className="bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
              Journey
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-sm text-base leading-relaxed text-slate-400">
            Find work, hire talent, and get things done.
          </p>
        </div>
      </div>

      {/* RIGHT — form */}
      <div className="flex w-full flex-1 items-center justify-center overflow-y-auto bg-white px-6 py-10 lg:w-[45%]">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center justify-center lg:justify-start">
            <img src="/logo.svg" alt="GetDone Logo" className="h-8 w-auto object-contain" />
          </div>

          {status === "success" ? (
  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-8 text-center">
    <h2 className="text-lg font-semibold text-emerald-800">
      Account created
    </h2>
    <p className="mt-2 text-sm text-emerald-700">
      Welcome to Get Done, {form.name.split(" ")[0] || "there"}. You're all set.
    </p>
    <p className="mt-3 text-xs text-emerald-600">
      Redirecting...
    </p>
  </div>
): (
            <>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Create Account</h1>
              <p className="mt-1.5 text-sm text-slate-500">Join thousands of freelancers and employers.</p>

              <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-4">
                <FormField
                  id="name"
                  label="Full Name"
                  value={form.name}
                  onChange={update("name")}
                  error={errors.name}
                  autoComplete="name"
                />
                <FormField
                  id="email"
                  label="Email Address"
                  type="email"
                  value={form.email}
                  onChange={update("email")}
                  error={errors.email}
                  autoComplete="email"
                />
                <FormField
                  id="password"
                  label="Password"
                  value={form.password}
                  onChange={update("password")}
                  error={errors.password}
                  autoComplete="new-password"
                  showToggle
                  visible={showPassword}
                  onToggle={() => setShowPassword((v) => !v)}
                />
                <FormField
                  id="confirm"
                  label="Confirm Password"
                  value={form.confirm}
                  onChange={update("confirm")}
                  error={errors.confirm}
                  autoComplete="new-password"
                  showToggle
                  visible={showConfirm}
                  onToggle={() => setShowConfirm((v) => !v)}
                />

                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:from-blue-500 hover:to-blue-600 hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:ring-offset-2"
                >
                  {status === "loading" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating account…
                    </>
                  ) : (
                    "Create Account"
                  )}
                </button>
              </form>

              <div className="my-6 flex items-center gap-3">
                <span className="h-px flex-1 bg-slate-200" />
                <span className="text-xs font-medium uppercase tracking-wide text-slate-400">Or</span>
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              {/* <button
  onClick={async () => {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin,
      },
    });
  }}
>
  Continue with Google
</button> */}
<button
            onClick={async () => {
              const redirectTo = Capacitor.isNativePlatform()
                ? "com.getdone.app://login"
                : window.location.origin;

              await supabase.auth.signInWithOAuth({
                provider: "google",
                options: {
                  redirectTo,
                },
              });
            }}
            className="w-full flex items-center justify-center gap-3 border border-slate-300 py-3 rounded-xl hover:bg-slate-50 transition"
          >
            <FcGoogle className="text-xl" />
            Continue with Google
          </button>
              <p className="mt-7 text-center text-sm text-slate-500">
                Already have an account?{" "}
                <button type="button" className="font-medium text-blue-600 hover:text-blue-700 hover:underline focus:outline-none">
                  Sign In
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.28 1.48-1.13 2.73-2.41 3.58v2.97h3.86c2.26-2.09 3.57-5.17 3.57-8.79z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-2.97c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.07C3.24 21.3 7.27 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.31a7.21 7.21 0 0 1 0-4.62V6.62H1.27a11.97 11.97 0 0 0 0 10.76l4-3.07z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.27 0 3.24 2.7 1.27 6.62l4 3.07C6.22 6.86 8.87 4.75 12 4.75z"
      />
    </svg>
  );
}