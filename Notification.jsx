import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import { useAuth } from "../context/Usercontext";
import {
  BellIcon,
  CheckCircleIcon,
  XCircleIcon,
  ChatBubbleLeftRightIcon,
  BriefcaseIcon,
  CheckIcon,
  LockClosedIcon,
  BanknotesIcon,
} from "@heroicons/react/24/solid";
import { BellSlashIcon } from "@heroicons/react/24/outline";

// ── Icon & colour map per notification type ─────────────────
const TYPE_CONFIG = {
  application_received: {
    icon: BriefcaseIcon,
    bg: "bg-violet-100",
    text: "text-violet-600",
    label: "Application Received",
  },
  worker_accepted: {
    icon: CheckCircleIcon,
    bg: "bg-emerald-100",
    text: "text-emerald-600",
    label: "Application Accepted",
  },
  worker_rejected: {
    icon: XCircleIcon,
    bg: "bg-red-100",
    text: "text-red-500",
    label: "Application Rejected",
  },
  new_message: {
    icon: ChatBubbleLeftRightIcon,
    bg: "bg-blue-100",
    text: "text-blue-600",
    label: "New Message",
  },
  job_closed: {
    icon: LockClosedIcon,
    bg: "bg-orange-100",
    text: "text-orange-600",
    label: "Job Closed",
  },
  withdrawal_requested: {
    icon: BanknotesIcon,
    bg: "bg-amber-100",
    text: "text-amber-600",
    label: "Withdrawal Requested",
  },
  withdrawal_rejected: {
    icon: BanknotesIcon,
    bg: "bg-red-100",
    text: "text-red-500",
    label: "Withdrawal Rejected",
  },
};

const DEFAULT_CONFIG = {
  icon: BellIcon,
  bg: "bg-slate-100",
  text: "text-slate-500",
  label: "Notification",
};

function timeAgo(dateString) {
  const now = new Date();
  const date = new Date(dateString);
  const diff = Math.floor((now - date) / 1000); // seconds

  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export default function Notification() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [senderNames, setSenderNames] = useState({});

  // ── Fetch sender names for new_message notifications ───
  const fetchSenderNames = async (notifs) => {
    const messageNotifs = notifs.filter(
      (n) => n.type === "new_message" && n.reference_id
    );
    const convIds = [...new Set(messageNotifs.map((n) => n.reference_id))];
    if (convIds.length === 0) return;

    const { data: conversations } = await supabase
      .from("conversations")
      .select(
        `
        id,
        worker:profiles!worker_id(id, full_name),
        employer:profiles!employer_id(id, full_name)
      `
      )
      .in("id", convIds);

    if (conversations) {
      const map = {};
      conversations.forEach((conv) => {
        const isCurrentUserWorker = conv.worker?.id === user.id;
        const sender = isCurrentUserWorker ? conv.employer : conv.worker;
        map[conv.id] = sender?.full_name || null;
      });
      setSenderNames(map);
    }
  };

  // ── Fetch notifications ─────────────────────────────────
  const fetchNotifications = async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setNotifications(data || []);
      fetchSenderNames(data || []);
    } catch (err) {
      console.error("Error fetching notifications:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    // Mark all as read when the notification page is opened
    if (user?.id) {
      supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", user.id)
        .eq("is_read", false)
        .then(() => {
          // Update local state to reflect all as read
          setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
        });
    }
  }, [user]);

  // ── Real-time subscription ──────────────────────────────
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel("notifications-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        () => fetchNotifications()
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [user]);

  // ── Mark single notification as read ───────────────────
  const markAsRead = async (id) => {
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id);

    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
  };

  // ── Mark all as read ────────────────────────────────────
  const markAllAsRead = async () => {
    if (!user?.id) return;
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", user.id)
      .eq("is_read", false);

    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  // ── Handle notification click (navigate + mark read) ───
  const handleClick = async (notif) => {
    if (!notif.is_read) await markAsRead(notif.id);

    if (notif.type === "new_message" && notif.reference_id) {
      navigate(`/account/chat/${notif.reference_id}`);
    } else if (
      (notif.type === "worker_accepted" || notif.type === "worker_rejected" || notif.type === "job_closed") &&
      notif.reference_id
    ) {
      navigate("/account/application");
    } else if (notif.type === "application_received" && notif.reference_id) {
      navigate("/account/posted-jobs");
    } else if (notif.type === "withdrawal_requested") {
      navigate("/admin");
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  // ── Render ──────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-7 h-7 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 bg-white border-b border-slate-200 shrink-0 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
            <BellIcon className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900">Notifications</h1>
            <p className="text-[11px] text-slate-400">
              {unreadCount > 0 ? `${unreadCount} unread` : "All caught up!"}
            </p>
          </div>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={markAllAsRead}
            className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-xl transition"
          >
            <CheckIcon className="w-3.5 h-3.5" />
            Mark all read
          </button>
        )}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-4 pb-24 md:pb-4 space-y-2">
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-16 space-y-3">
            <div className="w-14 h-14 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center">
              <BellSlashIcon className="w-7 h-7" />
            </div>
            <p className="font-semibold text-slate-600 text-sm">No notifications yet</p>
            <p className="text-xs text-slate-400 max-w-xs">
              You'll see updates here when someone applies to your job, accepts your application, or sends you a message.
            </p>
          </div>
        ) : (
          notifications.map((notif) => {
            const config = TYPE_CONFIG[notif.type] || DEFAULT_CONFIG;
            const Icon = config.icon;
            const isUnread = !notif.is_read;

            return (
              <div
                key={notif.id}
                onClick={() => handleClick(notif)}
                className={`flex items-start gap-3 p-4 rounded-2xl border cursor-pointer transition-all duration-150 ${
                  isUnread
                    ? "bg-white border-blue-100 shadow-sm hover:shadow-md hover:border-blue-200"
                    : "bg-white/60 border-slate-100 hover:bg-white hover:border-slate-200"
                }`}
              >
                {/* Icon */}
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${config.bg}`}
                >
                  <Icon className={`w-4.5 h-4.5 ${config.text}`} />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2 mb-0.5">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wide ${config.text}`}
                    >
                      {config.label}
                    </span>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {timeAgo(notif.created_at)}
                    </span>
                  </div>
                  <p
                    className={`text-sm font-semibold truncate ${
                      isUnread ? "text-slate-900" : "text-slate-600"
                    }`}
                  >
                    {notif.type === "new_message" && senderNames[notif.reference_id]
                      ? `${senderNames[notif.reference_id]} sent a message`
                      : notif.title}
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed mt-0.5 line-clamp-2">
                    {notif.message}
                  </p>
                </div>

                {/* Unread dot */}
                {isUnread && (
                  <div className="w-2 h-2 bg-blue-600 rounded-full shrink-0 mt-1.5" />
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}