import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/Usercontext';

export default function Hero() {
  const navigate = useNavigate();
  const { user } = useAuth();
  return (
    <section className={`relative bg-white overflow-hidden lg:pt-0 ${user ? 'pt-safe-top' : ''}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-24">
        {/* Two-column layout on desktop, single-column on mobile */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">

          {/* Left Column: Content */}
          <div className="flex flex-col justify-center text-left">

            {/* Badge */}
            <div className="self-start mb-6 inline-flex items-center space-x-2 bg-blue-50 border border-blue-100 px-4 py-1.5 rounded-full text-xs font-semibold text-blue-700 uppercase tracking-wider">
              <span>One Account</span>
              <span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span>
              <span>Hire & Work</span>
            </div>

            {/* Main Heading */}
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-slate-900 tracking-tight leading-tight">
              Hire Skilled Workers <br className="hidden sm:inline" />
              or Find Jobs Near You
            </h1>

            {/* Subheading */}
            <p className="mt-4 text-sm sm:text-lg text-slate-500 leading-relaxed max-w-xl">
              GetDone connects customers with trusted professionals and helps workers discover local job opportunities. Post work, offer services, and manage everything from one account.
            </p>

            {/* CTA Buttons */}
            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl shadow-md hover:shadow-lg active:scale-98 transition-all duration-150 text-sm hover:cursor-pointer" onClick={()=>navigate('/job-find')} >
                Find Work
              </button>
              <button className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3.5 bg-white hover:bg-slate-50 text-slate-800 font-bold rounded-2xl border border-slate-200 shadow-xs active:scale-98 transition-all duration-150 text-sm hover:cursor-pointer"  onClick={()=>navigate('/post-job')}>
                Hire Workers
              </button>
            </div>

            {/* Trust Text */}
            <div className="mt-6 flex items-center space-x-2.5 text-slate-400">
              <svg
                className="w-5 h-5 text-blue-600 flex-shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              <span className="text-xs font-semibold leading-snug">
                Trusted by workers, freelancers, and local service providers.
              </span>
            </div>

          </div>

          {/* Right Column: Hero Image */}
          <div className="relative w-full flex justify-center mt-6 lg:mt-0 px-4 sm:px-0">
            {/* Soft decorative shadow background */}
            <div className="absolute inset-0 bg-blue-100 rounded-2xl transform rotate-1 scale-102 filter blur-sm opacity-30 hidden sm:block"></div>

            <img
              src="/hero_workers.png"
              alt="GetDone workspace: posting a job online, searching for remote opportunities, and professionals collaborating on a laptop."
              className="relative w-full max-w-[280px] sm:max-w-lg lg:max-w-none h-auto object-cover rounded-2xl shadow-lg border border-gray-200"
            />
          </div>

        </div>
      </div>
    </section>
  );
}
