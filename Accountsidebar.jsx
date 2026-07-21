import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  ClipboardDocumentListIcon,
  BellIcon,
  ArrowRightOnRectangleIcon,
  ChatBubbleLeftRightIcon,
  BriefcaseIcon,
  BookmarkIcon,
  UserIcon,
  Squares2X2Icon,
  MagnifyingGlassIcon,
  PlusCircleIcon,
  WalletIcon,
} from "@heroicons/react/24/outline";
import { supabase } from "../supabaseClient";
import { useAuth } from "../context/Usercontext";


export default function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const isActive = (path) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname === path || location.pathname.startsWith(path + "/");
  };

  const btnClass = (active) =>
    `flex items-center justify-between px-4 py-3 rounded-xl transition w-full text-left ${active
      ? "bg-blue-100 text-blue-600 font-semibold"
      : "text-slate-700 hover:bg-slate-100"
    }`;

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login");
  };

  // ── Unread Messages count ──────────────────────────
  useEffect(() => {
    if (!user?.id) return;

    const fetchUnreadMessages = async () => {
      try {
        const { data, error } = await supabase
          .from("conversations")
          .select("worker_id, employer_id, unread_count_worker, unread_count_employer")
          .or(`worker_id.eq.${user.id},employer_id.eq.${user.id}`);

        if (error) throw error;

        let total = 0;
        data.forEach((conv) => {
          if (conv.worker_id === user.id) {
            total += conv.unread_count_worker || 0;
          } else if (conv.employer_id === user.id) {
            total += conv.unread_count_employer || 0;
          }
        });
        setUnreadMessages(total);
      } catch (err) {
        console.error("Error fetching unread messages:", err);
      }
    };

    fetchUnreadMessages();

    const channel = supabase
      .channel("sidebar-unread-messages")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "conversations",
          filter: `worker_id=eq.${user.id}`,
        },
        fetchUnreadMessages
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "conversations",
          filter: `employer_id=eq.${user.id}`,
        },
        fetchUnreadMessages
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // ── Unread Notifications count ──────────────────────
  useEffect(() => {
    if (!user?.id) return;

    const fetchUnreadNotifications = async () => {
      try {
        const { count, error } = await supabase
          .from("notifications")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("is_read", false);

        if (error) throw error;
        setUnreadNotifications(count || 0);
      } catch (err) {
        console.error("Error fetching unread notifications:", err);
      }
    };

    fetchUnreadNotifications();

    const notifChannel = supabase
      .channel("sidebar-unread-notifications")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        fetchUnreadNotifications
      )
      .subscribe();

    return () => {
      supabase.removeChannel(notifChannel);
    };
  }, [user]);

  return (
    <aside className="bg-white border border-slate-200 shadow-sm rounded-2xl p-4 h-full flex flex-col overflow-hidden">
      {/* TOP MENU */}
      <div className="space-y-2">
        {/* Dashboard */}
        <button
          onClick={() => navigate("/")}
          className={btnClass(isActive("/"))}
        >
          <div className="flex items-center gap-3">
            <Squares2X2Icon className="w-5 h-5" />
            <span>Dashboard</span>
          </div>
        </button>

        {/* Find Jobs */}
        <button
          onClick={() => navigate("/job-find")}
          className={btnClass(isActive("/job-find"))}
        >
          <div className="flex items-center gap-3">
            <MagnifyingGlassIcon className="w-5 h-5" />
            <span>Find Jobs</span>
          </div>
        </button>

        {/* Post a Job */}
        <button
          onClick={() => navigate("/post-job")}
          className={btnClass(isActive("/post-job"))}
        >
          <div className="flex items-center gap-3">
            <PlusCircleIcon className="w-5 h-5" />
            <span>Post a Job</span>
          </div>
        </button>

        {/* Applications (Worker) */}
        <button
          onClick={() => navigate("/account/application")}
          className={btnClass(isActive("/account/application"))}
        >
          <div className="flex items-center gap-3">
            <ClipboardDocumentListIcon className="w-5 h-5" />
            <span>Applications</span>
          </div>
        </button>

        {/* My Posted Jobs (Employer) */}
        <button
          onClick={() => navigate("/account/posted-jobs")}
          className={btnClass(isActive("/account/posted-jobs"))}
        >
          <div className="flex items-center gap-3">
            <BriefcaseIcon className="w-5 h-5" />
            <span>My Posted Jobs</span>
          </div>
        </button>

        {/* Saved Jobs */}
        <button
          onClick={() => navigate("/account/saved-jobs")}
          className={btnClass(isActive("/account/saved-jobs"))}
        >
          <div className="flex items-center gap-3">
            <BookmarkIcon className="w-5 h-5" />
            <span>Saved Jobs</span>
          </div>
        </button>

        {/* Conversations */}
        <button
          onClick={() => navigate("/account/chat")}
          className={btnClass(isActive("/account/chat"))}
        >
          <div className="flex items-center gap-3">
            <ChatBubbleLeftRightIcon className="w-5 h-5" />
            <span>Conversations</span>
          </div>
          {unreadMessages > 0 && (
            <span className="bg-blue-600 text-white text-xs font-bold px-2 py-0.5 rounded-full min-w-5 text-center animate-pulse">
              {unreadMessages}
            </span>
          )}
        </button>

        {/* Notifications */}
        <button
          onClick={async () => {
            // Clear badge instantly in UI
            setUnreadNotifications(0);
            navigate("/account/notification");
            // Mark all unread as read in Supabase (fire-and-forget)
            if (user?.id) {
              supabase
                .from("notifications")
                .update({ is_read: true })
                .eq("user_id", user.id)
                .eq("is_read", false)
                .then();
            }
          }}
          className={btnClass(isActive("/account/notification"))}
        >
          <div className="flex items-center gap-3">
            <BellIcon className="w-5 h-5" />
            <span>Notifications</span>
          </div>
          {unreadNotifications > 0 && (
            <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full min-w-5 text-center">
              {unreadNotifications}
            </span>
          )}
        </button>

        {/* View Profile */}
        <button
          onClick={() => navigate("/profile")}
          className={btnClass(isActive("/profile"))}
        >
          <div className="flex items-center gap-3">
            <UserIcon className="w-5 h-5" />
            <span>View Profile</span>
          </div>
        </button>

        {/* Wallet */}
        <button
          onClick={() => navigate("/wallet")}
          className={btnClass(isActive("/wallet"))}
        >
          <div className="flex items-center gap-3">
            <WalletIcon className="w-5 h-5" />
            <span>Wallet</span>
          </div>
        </button>
      </div>

      {/* PUSH TO BOTTOM */}
      {/* Sign Out removed – handled via top navbar */}
    </aside>
  );
}