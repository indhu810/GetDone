



import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import { Bars3Icon, XMarkIcon, HomeIcon, MagnifyingGlassIcon, InformationCircleIcon } from "@heroicons/react/24/outline";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    // Fetch current user session on mount
    const getInitialUser = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        setUser(user);
      } catch (error) {
        console.error("Error getting user:", error);
      } finally {
        setLoading(false);
      }
    };

    getInitialUser();

    // Listen for auth state changes globally
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const handleHowItWorks = () => {
    if (window.location.pathname !== "/") {
      navigate("/");
      setTimeout(() => {
        document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" });
      }, 150);
    } else {
      document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" });
    }
    setOpen(false);
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      setOpen(false);
      navigate("/");
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  const avatarUrl = user?.user_metadata?.avatar_url || user?.user_metadata?.picture;

  console.log("Navbar User:", user);
  return (
    <nav className={`bg-white border-b sticky top-0 z-50 pt-safe-top md:pt-0 ${user ? "hidden md:block" : ""}`}>
      <div className="max-w-7xl mx-auto px-4 flex justify-between items-center h-20">
        {/* Logo */}
        <Link to="/" className="flex items-center">
          <img src="/logo.svg" alt="GetDone Logo" className="h-9 w-auto object-contain" />
        </Link>

        {/* Desktop Menu */}
        <div className="hidden md:flex items-center space-x-8">
          <Link to="/" className="text-gray-600 hover:text-black">
            Home
          </Link>
          <button onClick={handleHowItWorks} className="text-gray-600 hover:text-black cursor-pointer">
            How It Works
          </button>

          {!loading && (
            user ? (
              <div className="flex items-center space-x-3 border-l pl-6">
                {/* Clickable avatar/profile */}
                <button
                  onClick={() => navigate("/account")}
                  className="flex items-center gap-2 hover:opacity-80 transition-opacity cursor-pointer"
                  title="My Profile"
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt="User Profile"
                      className="w-10 h-10 rounded-full object-cover border-2 border-blue-200 hover:border-blue-400 transition-colors"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-blue-100 border-2 border-blue-200 flex items-center justify-center text-blue-600 font-bold text-sm">
                      {(user.email || "U").charAt(0).toUpperCase()}
                    </div>
                  )}
                </button>

                <button
                  onClick={() => navigate("/account")}
                  className="text-gray-700 hover:text-blue-600 font-medium text-sm transition-colors cursor-pointer"
                >
                  My Profile
                </button>

                <button
                  onClick={handleLogout}
                  className="bg-red-50 text-red-600 hover:bg-red-100 px-4 py-2 rounded-lg font-medium text-sm transition-colors cursor-pointer"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="space-x-4 border-l pl-6">
                <button
                  className="text-gray-650 hover:text-black"
                  onClick={() => navigate("/login")}
                >
                  Login
                </button>
                <button
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg"
                  onClick={() => navigate("/register")}
                >
                  Register
                </button>
              </div>
            )
          )}
        </div>

        {/* Mobile Button / Action Buttons */}
        <div className="md:hidden flex items-center gap-2">
          {!loading && (
            user ? (
              <button
                className="p-2 text-gray-600 hover:text-blue-600 focus:outline-none bg-slate-50 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                onClick={() => setOpen(!open)}
              >
                {open ? <XMarkIcon className="w-6 h-6" /> : <Bars3Icon className="w-6 h-6" />}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  className="text-slate-600 hover:text-black font-semibold text-sm px-3 py-1.5 cursor-pointer"
                  onClick={() => navigate("/login")}
                >
                  Login
                </button>
                <button
                  className="bg-blue-600 text-white font-semibold text-xs px-3.5 py-2 rounded-xl shadow-xs cursor-pointer hover:bg-blue-700 transition-colors"
                  onClick={() => navigate("/register")}
                >
                  Register
                </button>
              </div>
            )
          )}
        </div>
      </div>

      {/* Mobile Menu */}
      {open && (
        <div className="md:hidden px-4 pb-6 pt-3 space-y-2 border-t border-slate-100 bg-white shadow-sm">
          <Link to="/" className="flex items-center gap-3 px-4 py-3 text-slate-700 font-semibold rounded-xl hover:bg-slate-50 transition-colors" onClick={() => setOpen(false)}>
            <HomeIcon className="w-5 h-5 text-slate-400" />
            Home
          </Link>
          <Link to="/job-find" className="flex items-center gap-3 px-4 py-3 text-slate-700 font-semibold rounded-xl hover:bg-slate-50 transition-colors" onClick={() => setOpen(false)}>
            <MagnifyingGlassIcon className="w-5 h-5 text-slate-400" />
            Find Jobs
          </Link>
          <button
            onClick={handleHowItWorks}
            className="flex items-center gap-3 px-4 py-3 text-slate-700 font-semibold rounded-xl hover:bg-slate-50 transition-colors w-full text-left"
          >
            <InformationCircleIcon className="w-5 h-5 text-slate-400" />
            How It Works
          </button>

          {!loading && (
            user ? (
              <div className="border-t pt-3 space-y-3">
                <button
                  onClick={() => { setOpen(false); navigate("/account"); }}
                  className="flex items-center gap-3 w-full px-4 py-2.5 rounded-lg hover:bg-blue-50 transition-colors"
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt="User Profile"
                      className="w-10 h-10 rounded-full object-cover border-2 border-blue-200"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-blue-100 border-2 border-blue-200 flex items-center justify-center text-blue-600 font-bold text-sm shrink-0">
                      {(user.email || "U").charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="text-left">
                    <span className="block text-sm font-semibold text-gray-800">My Profile</span>
                    <span className="block text-xs text-gray-500 truncate max-w-[180px]">{user.email}</span>
                  </div>
                </button>
                <button
                  onClick={handleLogout}
                  className="w-full text-left bg-red-50 text-red-600 hover:bg-red-100 px-4 py-2 rounded-lg font-medium transition-colors"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="border-t pt-3 space-y-3 px-2">
                <button
                  className="block w-full text-center px-4 py-3 font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                  onClick={() => {
                    setOpen(false);
                    navigate("/login");
                  }}
                >
                  Login
                </button>
                <button
                  className="block w-full text-center px-4 py-3 font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-sm"
                  onClick={() => {
                    setOpen(false);
                    navigate("/register");
                  }}
                >
                  Register
                </button>
              </div>
            )
          )}
        </div>
      )}
    </nav>
  );
}
