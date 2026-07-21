import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  HomeIcon,
  BriefcaseIcon,
  PlusCircleIcon,
  ChatBubbleLeftRightIcon,
  UserIcon,
} from "@heroicons/react/24/outline";
import {
  HomeIcon as HomeIconSolid,
  BriefcaseIcon as BriefcaseIconSolid,
  PlusCircleIcon as PlusCircleIconSolid,
  ChatBubbleLeftRightIcon as ChatBubbleLeftRightSolid,
  UserIcon as UserIconSolid,
} from "@heroicons/react/24/solid";
import { supabase } from "../supabaseClient";
import { useAuth } from "../context/Usercontext";

export default function MobileBottomNavbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const isActive = (path) => {
    if (path === "/") {
      return location.pathname === "/";
    }
    if (path === "/account") {
      return location.pathname.startsWith("/account") && !location.pathname.startsWith("/account/chat");
    }
    return location.pathname.startsWith(path);
  };

  // ── Unread Messages Count ──────────────────────────
  useEffect(() => {
    if (!user?.id) {
      setUnreadMessages(0);
      return;
    }

    const fetchUnreadMessages = async () => {
      try {
        const { data, error } = await supabase
          .from("conversations")
          .select("worker_id, employer_id, unread_count_worker, unread_count_employer")
          .or(`worker_id.eq.${user.id},employer_id.eq.${user.id}`);

        if (error) throw error;

        let total = 0;
        data?.forEach((conv) => {
          if (conv.worker_id === user.id) {
            total += conv.unread_count_worker || 0;
          } else if (conv.employer_id === user.id) {
            total += conv.unread_count_employer || 0;
          }
        });
        setUnreadMessages(total);
      } catch (err) {
        console.error("Error fetching unread messages on mobile nav:", err);
      }
    };

    fetchUnreadMessages();

    const channel = supabase
      .channel("mobile-unread-messages")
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

  // ── Unread Notifications Count ──────────────────────
  useEffect(() => {
    if (!user?.id) {
      setUnreadNotifications(0);
      return;
    }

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
        console.error("Error fetching unread notifications on mobile nav:", err);
      }
    };

    fetchUnreadNotifications();

    const notifChannel = supabase
      .channel("mobile-unread-notifications")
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

  const navItems = [
    {
      label: "Home",
      path: "/",
      Icon: HomeIcon,
      IconSolid: HomeIconSolid,
    },
    {
      label: "Find Jobs",
      path: "/job-find",
      Icon: BriefcaseIcon,
      IconSolid: BriefcaseIconSolid,
    },
    {
      label: "Post Job",
      path: "/post-job",
      Icon: PlusCircleIcon,
      IconSolid: PlusCircleIconSolid,
    },
    {
      label: "Messages",
      path: "/account/chat",
      Icon: ChatBubbleLeftRightIcon,
      IconSolid: ChatBubbleLeftRightSolid,
      badge: unreadMessages,
    },
    {
      label: "Account",
      path: "/account",
      Icon: UserIcon,
      IconSolid: UserIconSolid,
      badge: unreadNotifications,
      avatar: user?.user_metadata?.avatar_url || user?.user_metadata?.picture,
    },
  ];

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t border-slate-200/80 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] pb-safe-bottom flex justify-around items-center h-16 px-2">
      {navItems.map((item) => {
        const active = isActive(item.path);
        const IconComponent = active ? item.IconSolid : item.Icon;

        return (
          <button
            key={item.label}
            onClick={() => navigate(item.path)}
            className="flex flex-col items-center justify-center flex-1 h-full py-2 text-slate-500 relative select-none hover:text-blue-600 active:scale-95 transition-all cursor-pointer"
          >
            <div className="relative flex items-center justify-center">
              {item.avatar ? (
                <img
                  src={item.avatar}
                  alt="Profile"
                  className={`w-6 h-6 rounded-full object-cover border transition-all ${
                    active ? "border-blue-600 scale-105" : "border-slate-300"
                  }`}
                />
              ) : (
                <IconComponent
                  className={`w-6 h-6 transition-all ${
                    active ? "text-blue-600 scale-105" : "text-slate-500"
                  }`}
                />
              )}

              {/* Badge count */}
              {item.badge > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[9px] font-bold h-4.5 w-4.5 rounded-full flex items-center justify-center border-2 border-white">
                  {item.badge}
                </span>
              )}
            </div>
            <span
              className={`text-[10px] mt-1 font-medium transition-all ${
                active ? "text-blue-600 font-semibold" : "text-slate-500"
              }`}
            >
              {item.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
