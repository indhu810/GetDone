import React, { useState, useEffect } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import { useAuth } from "../context/Usercontext";
import { DashboardSkeleton } from "./Skeletons";
import { toast } from "react-hot-toast";
import { uploadAvatar } from "../lib/avatar";
import {
  HiOutlineClipboardList,
  HiOutlineBookmark,
  HiOutlineChatAlt2,
  HiOutlineBell,
  HiOutlineBriefcase,
  HiOutlineLogout,
  HiStar,
  HiChevronRight,
  HiOutlineUser,
  HiOutlineCreditCard,
} from "react-icons/hi";

// On desktop (md+), redirect to the sidebar-based Applications page.
// The dashboard widget grid is only for mobile.
function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(
    typeof window !== "undefined" ? window.innerWidth >= 768 : false
  );
  useEffect(() => {
    const handler = () => setIsDesktop(window.innerWidth >= 768);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);
  return isDesktop;
}

const CARD_CONFIG = [
  {
    title: "Applications",
    subtitle: "Track your job applications",
    icon: HiOutlineClipboardList,
    path: "/account/application",
    gradient: "from-blue-500 to-blue-700",
    glow: "shadow-blue-200",
    ring: "ring-blue-100",
    lightBg: "bg-blue-50",
    lightText: "text-blue-600",
    countKey: "applications",
    badgeKey: null,
  },
  {
    title: "Saved Jobs",
    subtitle: "Your bookmarked listings",
    icon: HiOutlineBookmark,
    path: "/account/saved-jobs",
    gradient: "from-violet-500 to-purple-700",
    glow: "shadow-violet-200",
    ring: "ring-violet-100",
    lightBg: "bg-violet-50",
    lightText: "text-violet-600",
    countKey: "saved",
    badgeKey: null,
  },
  {
    title: "Conversations",
    subtitle: "Chat with employers & workers",
    icon: HiOutlineChatAlt2,
    path: "/account/chat",
    gradient: "from-emerald-500 to-teal-600",
    glow: "shadow-emerald-200",
    ring: "ring-emerald-100",
    lightBg: "bg-emerald-50",
    lightText: "text-emerald-600",
    countKey: "chat",
    badgeKey: "unreadChat",
  },
  {
    title: "Notifications",
    subtitle: "Alerts & status updates",
    icon: HiOutlineBell,
    path: "/account/notification",
    gradient: "from-pink-500 to-rose-600",
    glow: "shadow-pink-200",
    ring: "ring-pink-100",
    lightBg: "bg-pink-50",
    lightText: "text-pink-600",
    countKey: "notifications",
    badgeKey: "notifications",
  },
  {
    title: "My Posted Jobs",
    subtitle: "Jobs you've posted to get done",
    icon: HiOutlineBriefcase,
    path: "/account/posted-jobs",
    gradient: "from-amber-500 to-orange-500",
    glow: "shadow-amber-200",
    ring: "ring-amber-100",
    lightBg: "bg-amber-50",
    lightText: "text-amber-600",
    countKey: "posted",
    badgeKey: null,
  },
  {
    title: "View Profile",
    subtitle: "Manage settings & details",
    icon: HiOutlineUser,
    path: "/profile",
    gradient: "from-indigo-500 to-blue-600",
    glow: "shadow-indigo-200",
    ring: "ring-indigo-100",
    lightBg: "bg-indigo-50",
    lightText: "text-indigo-600",
    countKey: null,
    badgeKey: null,
  },
  {
    title: "Wallet",
    subtitle: "Track payments & withdraw",
    icon: HiOutlineCreditCard,
    path: "/wallet",
    gradient: "from-teal-500 to-emerald-600",
    glow: "shadow-teal-200",
    ring: "ring-teal-100",
    lightBg: "bg-teal-50",
    lightText: "text-teal-600",
    countKey: null,
    badgeKey: null,
  },
];

export default function AccountDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  const [profile, setProfile] = useState(null);
  const [counts, setCounts] = useState({
    applications: 0,
    saved: 0,
    chat: 0,
    unreadChat: 0,
    notifications: 0,
    posted: 0,
  });
  const [loading, setLoading] = useState(true);

  // On desktop, the sidebar handles navigation — redirect straight to Applications
  if (isDesktop) {
    return <Navigate to="/account/application" replace />;
  }

  useEffect(() => {
    if (!user?.id) return;
    const fetchData = async () => {
      try {
        setLoading(true);
        const { data: profData } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();
        setProfile(profData);

        const [appsRes, savedRes, chatRes, convRes, notifRes, postedRes] =
          await Promise.all([
            supabase
              .from("applications")
              .select("*", { count: "exact", head: true })
              .eq("user_id", user.id),
            supabase
              .from("saved_jobs")
              .select("*", { count: "exact", head: true })
              .eq("user_id", user.id),
            supabase
              .from("conversations")
              .select("*", { count: "exact", head: true })
              .or(`worker_id.eq.${user.id},employer_id.eq.${user.id}`),
            supabase
              .from("conversations")
              .select("worker_id, employer_id, unread_count_worker, unread_count_employer")
              .or(`worker_id.eq.${user.id},employer_id.eq.${user.id}`),
            supabase
              .from("notifications")
              .select("*", { count: "exact", head: true })
              .eq("user_id", user.id)
              .eq("is_read", false),
            supabase
              .from("jobs")
              .select("*", { count: "exact", head: true })
              .eq("user_id", user.id),
          ]);

        let unreadChat = 0;
        convRes.data?.forEach((c) => {
          if (c.worker_id === user.id) unreadChat += c.unread_count_worker || 0;
          else if (c.employer_id === user.id)
            unreadChat += c.unread_count_employer || 0;
        });

        setCounts({
          applications: appsRes.count || 0,
          saved: savedRes.count || 0,
          chat: chatRes.count || 0,
          unreadChat,
          notifications: notifRes.count || 0,
          posted: postedRes.count || 0,
        });
      } catch (err) {
        console.error("Dashboard fetch error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user]);

  const [avatarBusy, setAvatarBusy] = useState(false);

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file || !user?.id) return;
    setAvatarBusy(true);
    try {
      const url = await uploadAvatar(user.id, file);
      setProfile((p) => ({ ...(p || {}), avatar_url: url }));
      toast.success("Profile photo updated!");
    } catch (err) {
      console.error("Avatar upload error:", err);
      toast.error(err.message || "Couldn't upload photo.");
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login");
  };

  if (loading) {
    return <DashboardSkeleton />;
  }

  const avatarUrl =
    profile?.avatar_url ||
    user?.user_metadata?.avatar_url ||
    user?.user_metadata?.picture;

  const displayName = profile?.full_name || user?.user_metadata?.name || "User";
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      {/* Hero Profile Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-900 px-5 pt-8 pb-16">
        {/* Decorative orbs */}
        <div className="absolute -top-10 -right-10 w-48 h-48 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-8 -left-8 w-40 h-40 rounded-full bg-violet-500/10 blur-2xl pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-32 rounded-full bg-indigo-600/5 blur-3xl pointer-events-none" />

        <div className="relative flex items-center gap-4">
          {/* Avatar */}
          <div className="relative shrink-0">
            <div className="w-16 h-16 rounded-2xl ring-2 ring-white/20 overflow-hidden bg-gradient-to-br from-blue-400 to-violet-500 flex items-center justify-center shadow-xl">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Profile"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-white font-black text-xl">{initials}</span>
              )}
            </div>
            <label
              htmlFor="avatar-upload-input"
              className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-white flex items-center justify-center shadow-md cursor-pointer hover:bg-slate-50 transition"
              title="Change photo"
            >
              {avatarBusy ? (
                <span className="w-3 h-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-blue-600">
                  <path d="M12.586 2.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793 3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                </svg>
              )}
            </label>
            <input
              id="avatar-upload-input"
              type="file"
              accept="image/*"
              className="hidden"
              disabled={avatarBusy}
              onChange={handleAvatarChange}
            />
          </div>

          {/* Info */}
          <div className="min-w-0 flex-1">
            <p className="text-white/50 text-[10px] font-bold uppercase tracking-widest mb-0.5">
              Welcome back
            </p>
            <h1 className="text-white text-xl font-extrabold leading-tight truncate">
              {displayName}
            </h1>
            <p className="text-white/40 text-xs truncate mt-0.5">{user?.email}</p>
          </div>
        </div>

        {/* Stats strip */}
        <div className="relative mt-6 flex items-center gap-3 flex-wrap">
          <span className="flex items-center gap-1 bg-amber-400/20 border border-amber-400/30 text-amber-300 text-[10px] font-bold px-3 py-1 rounded-full backdrop-blur-sm">
            <HiStar className="text-amber-400 text-xs" />
            {profile?.rating ? `${profile.rating} Rating` : "No Rating"}
          </span>
          {profile?.completion_rate && (
            <span className="bg-emerald-400/15 border border-emerald-400/25 text-emerald-300 text-[10px] font-bold px-3 py-1 rounded-full backdrop-blur-sm">
              ✓ {profile.completion_rate} Done
            </span>
          )}
        </div>
      </div>

      {/* Widget Cards */}
      <div className="px-4 -mt-8 pb-6 space-y-3">
        {/* Summary Row — 2 large numbers */}
        <div className="grid grid-cols-2 gap-3">
          {CARD_CONFIG.slice(0, 2).map((card) => {
            const Icon = card.icon;
            const count = counts[card.countKey] ?? 0;
            const badge = card.badgeKey ? counts[card.badgeKey] : 0;
            return (
              <button
                key={card.title}
                onClick={() => navigate(card.path)}
                className={`group relative bg-white rounded-2xl p-4 shadow-lg ${card.glow} shadow-md text-left overflow-hidden transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] cursor-pointer ring-1 ${card.ring}`}
              >
                {/* Gradient accent bar */}
                <div
                  className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${card.gradient} rounded-t-2xl`}
                />
                <div className="flex items-start justify-between mb-3">
                  <div
                    className={`w-9 h-9 rounded-xl ${card.lightBg} ${card.lightText} flex items-center justify-center`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  {badge > 0 && (
                    <span className="bg-red-500 text-white text-[9px] font-black h-5 w-5 rounded-full flex items-center justify-center shadow-sm">
                      {badge}
                    </span>
                  )}
                </div>
                <p className="text-3xl font-black text-slate-900 leading-none">
                  {count}
                </p>
                <p className={`text-xs font-bold mt-1 ${card.lightText}`}>
                  {card.title}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">
                  {card.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        {/* Remaining cards — full width list style */}
        <div className="space-y-2.5">
          {CARD_CONFIG.slice(2).map((card) => {
            const Icon = card.icon;
            const count = counts[card.countKey] ?? 0;
            const badge = card.badgeKey ? counts[card.badgeKey] : 0;
            return (
              <button
                key={card.title}
                onClick={() => navigate(card.path)}
                className={`group w-full bg-white rounded-2xl px-4 py-3.5 shadow-sm ring-1 ${card.ring} text-left flex items-center gap-4 transition-all duration-200 hover:shadow-md hover:scale-[1.01] active:scale-[0.99] cursor-pointer`}
              >
                {/* Icon */}
                <div
                  className={`w-11 h-11 rounded-xl bg-gradient-to-br ${card.gradient} flex items-center justify-center shrink-0 shadow-sm`}
                >
                  <Icon className="w-5 h-5 text-white" />
                </div>

                {/* Text */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900 leading-snug">
                    {card.title}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {card.subtitle}
                  </p>
                </div>

                {/* Count + badge + arrow */}
                <div className="flex items-center gap-2 shrink-0">
                  {card.countKey !== null && (
                    <span
                      className={`text-xl font-black ${card.lightText}`}
                    >
                      {count}
                    </span>
                  )}
                  {badge > 0 && (
                    <span className="bg-red-500 text-white text-[9px] font-black h-5 w-5 rounded-full flex items-center justify-center">
                      {badge}
                    </span>
                  )}
                  <HiChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-400 transition-colors" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Sign Out */}
        <button
          onClick={handleLogout}
          className="w-full mt-1 flex items-center justify-center gap-2 bg-white text-red-500 border border-red-100 font-bold py-3 px-4 rounded-2xl shadow-sm hover:bg-red-50 hover:shadow-md active:scale-[0.98] transition-all duration-200 cursor-pointer"
        >
          <HiOutlineLogout className="w-4 h-4" />
          <span className="text-sm">Sign Out</span>
        </button>
      </div>
    </div>
  );
}
