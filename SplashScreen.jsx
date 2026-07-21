import React from "react";

export default function SplashScreen() {
  return (
    <div className="fixed inset-0 z-9999 flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 select-none ">
      {/* Dynamic background rings */}
      <div className="absolute top-1/4 left-1/4 w-72 h-72 rounded-full bg-blue-500/10 blur-3xl pointer-events-none animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none animate-pulse" />

      {/* Centered Brand Container */}
      <div className="relative flex flex-col items-center text-center space-y-6 px-6">
        {/* Animated Brand Logo Icon */}
        <div className="relative flex items-center justify-center w-24 h-24 rounded-3xl bg-white/10 border border-white/20 shadow-2xl backdrop-blur-md">
          {/* Inner glowing dot */}
          <div className="absolute inset-2 rounded-2xl bg-gradient-to-br from-blue-400 to-indigo-600 shadow-inner flex items-center justify-center">
            <span className="text-white text-4xl font-black tracking-tighter">GD</span>
          </div>
          {/* Pulsing ring */}
          <div className="absolute -inset-1.5 rounded-[28px] border-2 border-blue-400/40 animate-ping opacity-60 pointer-events-none" />
        </div>

        {/* Brand Text */}
        <div className="space-y-2">
          <h1 className="text-4xl font-extrabold text-white tracking-widest uppercase">
            Get<span className="text-blue-400">Done</span>
          </h1>
          <p className="text-sm font-semibold text-blue-200/60 uppercase tracking-[0.2em]">
            Work.Earn.Grow.
          </p>
        </div>

        {/* Loading Spinner */}
        <div className="pt-8">
          <svg
            className="animate-spin h-7 w-7 text-blue-400"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        </div>
      </div>

      {/* Footer Branding */}
      <div className="absolute bottom-10 left-0 right-0 text-center">
        <p className="text-[10px] font-bold text-white/30 uppercase tracking-[0.3em]">
          Powered by Get Done
        </p>
      </div>
    </div>
  );
}
