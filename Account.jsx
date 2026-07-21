import { Outlet, useNavigate, useLocation } from "react-router-dom";
import Sidebar from "./Accountsidebar";
import Navbar from "./Navbar";
import React, { useState, useEffect } from "react";
import { supabase } from "../supabaseClient";
import { useAuth } from "../context/Usercontext";
import {
  ClipboardDocumentListIcon,
  BellIcon,
  ArrowRightOnRectangleIcon,
  ChatBubbleLeftRightIcon,
  BriefcaseIcon,
  BookmarkIcon,
  ArrowLeftIcon,
} from "@heroicons/react/24/outline";

export default function AccountLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const isSubPage = location.pathname !== "/account" && location.pathname !== "/account/";

  const isActive = (path) =>
    location.pathname === path || location.pathname.startsWith(path + "/");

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
        console.error("Error fetching unread messages in Account Layout:", err);
      }
    };

    fetchUnreadMessages();

    const channel = supabase
      .channel("account-unread-messages")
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
        console.error("Error fetching unread notifications in Account Layout:", err);
      }
    };

    fetchUnreadNotifications();

    const notifChannel = supabase
      .channel("account-unread-notifications")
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

  const tabs = [
    {
      name: "Applications",
      path: "/account/application",
      Icon: ClipboardDocumentListIcon,
    },
    {
      name: "Posted Jobs",
      path: "/account/posted-jobs",
      Icon: BriefcaseIcon,
    },
    {
      name: "Saved Jobs",
      path: "/account/saved-jobs",
      Icon: BookmarkIcon,
    },
    {
      name: "Conversations",
      path: "/account/chat",
      Icon: ChatBubbleLeftRightIcon,
      badge: unreadMessages,
    },
    {
      name: "Notifications",
      path: "/account/notification",
      Icon: BellIcon,
      badge: unreadNotifications,
    },
  ];

  const showMobileHeader = isSubPage && !location.pathname.startsWith("/account/chat");

  return (
    <div className="flex flex-col h-[calc(100vh-64px)] md:h-screen overflow-hidden bg-slate-50 pt-safe-top md:pt-0">
      <Navbar />
      <div className="flex-grow max-w-7xl w-full mx-auto grid grid-cols-1 md:grid-cols-12 gap-0 md:gap-6 p-0 md:p-6 overflow-hidden min-h-0">
        {/* Desktop Sidebar */}
        <div className="col-span-1 md:col-span-3 hidden md:block h-full overflow-hidden">
          <Sidebar />
        </div>
        
        {/* Main Content Area */}
        <div className="col-span-1 md:col-span-9 bg-white rounded-none md:rounded-2xl border-0 md:border border-slate-100 overflow-hidden flex flex-col h-full min-h-0">
          {/* Mobile Sub-page Back Navigation */}
          {showMobileHeader && (
            <div className="md:hidden flex items-center px-4 py-3 bg-white border-b border-slate-100 shrink-0">
              <button
                onClick={() => navigate("/account")}
                className="flex items-center gap-2 text-slate-700 hover:text-blue-600 font-semibold text-sm cursor-pointer select-none active:opacity-70 transition-opacity"
              >
                <ArrowLeftIcon className="w-5 h-5 text-slate-500" />
                <span>Back to Dashboard</span>
              </button>
            </div>
          )}

          <div className="flex-1 overflow-hidden flex flex-col min-h-0">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
}