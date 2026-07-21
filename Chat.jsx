import React, { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/Usercontext";
import {
  getConversations,
  getMessages,
  sendMessage,
  markMessagesAsSeen,
} from "../server/Chatserver";
import {
  ArrowLeftIcon,
  PaperAirplaneIcon,
  EllipsisVerticalIcon,
} from "@heroicons/react/24/solid";
import {
  ChatBubbleLeftRightIcon,
  CheckIcon,
} from "@heroicons/react/24/outline";

export default function Chat() {
  const { user } = useAuth();
  const CURRENT_USER_ID = user?.id;
  const { conversationId } = useParams();
  const navigate = useNavigate();

  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  
  // Real-time typing indicators
  const [isTyping, setIsTyping] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);
  
  const [partner, setPartner] = useState({
    name: "Chat Partner",
    avatar: null,
    jobTitle: "",
  });

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const channelRef = useRef(null);

  // 1. Fetch conversations list
  const loadConversations = async () => {
    if (!CURRENT_USER_ID) return;
    try {
      const data = await getConversations(CURRENT_USER_ID);
      setConversations(data || []);
    } catch (err) {
      console.error("Error loading conversations:", err);
    } finally {
      setLoadingConvs(false);
    }
  };

  useEffect(() => {
    loadConversations();
  }, [CURRENT_USER_ID]);

  // 2. Fetch messages & mark as read when conversationId changes
  useEffect(() => {
    if (!conversationId || !CURRENT_USER_ID) {
      setMessages([]);
      return;
    }

    const loadMessagesData = async () => {
      setLoadingMsgs(true);
      try {
        // Mark as seen
        await markMessagesAsSeen(conversationId, CURRENT_USER_ID);
        
        // Fetch messages
        const msgs = await getMessages(conversationId);
        setMessages(msgs || []);
        
        // Refresh conversations list to update unread badge local count
        loadConversations();
      } catch (err) {
        console.error("Error loading messages:", err);
      } finally {
        setLoadingMsgs(false);
      }
    };

    loadMessagesData();
  }, [conversationId, CURRENT_USER_ID]);

  // 3. Set up active conversation partner header details
  useEffect(() => {
    if (!conversationId || conversations.length === 0) return;
    const activeConv = conversations.find((c) => c.id === conversationId);
    if (activeConv) {
      const isWorker = activeConv.worker_id === CURRENT_USER_ID;
      const otherUser = isWorker ? activeConv.employer : activeConv.worker;
      setPartner({
        name: otherUser?.full_name || "Unknown",
        avatar: otherUser?.avatar_url || null,
        jobTitle: activeConv.jobs?.title || "Gig Details",
      });
    }
  }, [conversationId, conversations, CURRENT_USER_ID]);

  // 4. Set up Supabase Realtime subscriptions
  useEffect(() => {
    if (!CURRENT_USER_ID) return;

    // A. Listen to messages changes in the database
    const messagesChannel = supabase
      .channel("messages-realtime-room")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        async (payload) => {
          const newMsg = payload.new;
          // If the message is for the current open chat, append it
          if (newMsg.conversation_id === conversationId) {
            setMessages((prev) => {
              if (prev.some((m) => m.id === newMsg.id)) return prev;
              return [...prev, newMsg];
            });
            // Mark as read immediately
            if (newMsg.sender_id !== CURRENT_USER_ID) {
              await markMessagesAsSeen(conversationId, CURRENT_USER_ID);
            }
          }
          // Reload conversation previews
          loadConversations();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          const updatedMsg = payload.new;
          if (updatedMsg.conversation_id === conversationId) {
            setMessages((prev) =>
              prev.map((m) => (m.id === updatedMsg.id ? updatedMsg : m))
            );
          }
        }
      )
      .subscribe();

    // B. Listen to conversations metadata updates (last message preview, unread counts)
    const conversationsChannel = supabase
      .channel("conversations-realtime-room")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "conversations",
        },
        () => {
          loadConversations();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(messagesChannel);
      supabase.removeChannel(conversationsChannel);
    };
  }, [conversationId, CURRENT_USER_ID]);

  // 5. Broadcast & Listen to Typing Status via Realtime Broadcast
  useEffect(() => {
    if (!conversationId || !CURRENT_USER_ID) return;

    // Create a broadcast room for typing
    const typingChannel = supabase.channel(`typing-${conversationId}`);

    typingChannel
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (payload.userId !== CURRENT_USER_ID) {
          setPartnerTyping(payload.typing);
        }
      })
      .subscribe();

    channelRef.current = typingChannel;

    return () => {
      supabase.removeChannel(typingChannel);
    };
  }, [conversationId, CURRENT_USER_ID]);

  const handleTyping = () => {
    if (!channelRef.current) return;
    
    if (!isTyping) {
      setIsTyping(true);
      channelRef.current.send({
        type: "broadcast",
        event: "typing",
        payload: { userId: CURRENT_USER_ID, typing: true },
      });
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      channelRef.current?.send({
        type: "broadcast",
        event: "typing",
        payload: { userId: CURRENT_USER_ID, typing: false },
      });
    }, 2000);
  };

  // 6. Auto-scroll to the bottom of the chat list
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, partnerTyping]);

  // 7. Send message handler
  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim() || !conversationId) return;

    const messageText = text;
    setText("");
    
    // Stop typing indicator instantly
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    setIsTyping(false);
    channelRef.current?.send({
      type: "broadcast",
      event: "typing",
      payload: { userId: CURRENT_USER_ID, typing: false },
    });

    try {
      await sendMessage(conversationId, CURRENT_USER_ID, messageText);
    } catch (err) {
      console.error("Failed to send message:", err);
    }
  };

  // Helper formatting logic
  const groupMessagesByDate = (msgs) => {
    const groups = {};
    msgs.forEach((msg) => {
      const dateStr = new Date(msg.created_at).toDateString();
      if (!groups[dateStr]) groups[dateStr] = [];
      groups[dateStr].push(msg);
    });
    return groups;
  };

  const formatGroupHeader = (dateString) => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return "Today";
    if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatMessageTime = (dateString) => {
    return new Date(dateString).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const getInitials = (name) => {
    if (!name) return "?";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .substring(0, 2)
      .toUpperCase();
  };

  const messageGroups = groupMessagesByDate(messages);

  return (
    <div className="flex h-full w-full overflow-hidden bg-white">
      {/* 1. LEFT CONVERSATION LIST PANEL */}
      <div
        className={`w-full md:w-80 border-r border-slate-200 flex flex-col shrink-0 ${
          conversationId ? "hidden md:flex" : "flex"
        }`}
      >
        <div className="px-4 py-3 bg-white border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-800">Messages</h2>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {loadingConvs ? (
            <div className="flex justify-center items-center h-40">
              <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : conversations.length === 0 ? (
            <div className="p-6 text-center text-slate-400 text-sm">
              No conversations found.
            </div>
          ) : (
            conversations.map((conv) => {
              const isWorker = conv.worker_id === CURRENT_USER_ID;
              const otherUser = isWorker ? conv.employer : conv.worker;
              const unreadBadge = isWorker ? conv.unread_count_worker : conv.unread_count_employer;
              const isSelected = conv.id === conversationId;

              return (
                <div
                  key={conv.id}
                  onClick={() => navigate(`/account/chat/${conv.id}`)}
                  className={`flex items-start gap-3 p-4 cursor-pointer hover:bg-slate-50 transition-colors ${
                    isSelected ? "bg-blue-50/60 hover:bg-blue-50/60 border-l-4 border-blue-600" : ""
                  }`}
                >
                  {/* Avatar */}
                  <div className="relative shrink-0">
                    {otherUser?.avatar_url ? (
                      <img
                        src={otherUser.avatar_url}
                        alt={otherUser.full_name}
                        className="w-10 h-10 rounded-full object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold">
                        {getInitials(otherUser?.full_name)}
                      </div>
                    )}
                  </div>

                  {/* Previews */}
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline mb-0.5">
                      <h4 className="text-xs font-bold text-slate-800 truncate">
                        {otherUser?.full_name || "Unknown"}
                      </h4>
                      {conv.last_message_at && (
                        <span className="text-[10px] text-slate-400">
                          {new Date(conv.last_message_at).toLocaleDateString() === new Date().toLocaleDateString()
                            ? new Date(conv.last_message_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            : new Date(conv.last_message_at).toLocaleDateString([], { month: 'short', day: 'numeric' })
                          }
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium truncate mb-1">
                      {conv.jobs?.title || "Gig details"}
                    </p>
                    <p className={`text-[11px] truncate ${unreadBadge > 0 ? "text-slate-900 font-bold" : "text-slate-450"}`}>
                      {conv.last_message || "No messages yet"}
                    </p>
                  </div>

                  {/* Unread Badge */}
                  {unreadBadge > 0 && (
                    <span className="bg-blue-600 text-white text-[10px] font-bold h-4.5 min-w-4.5 px-1 rounded-full flex items-center justify-center shrink-0">
                      {unreadBadge}
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 2. RIGHT ACTIVE CHAT PANEL */}
      <div
        className={`flex-1 flex flex-col bg-slate-50 ${
          !conversationId ? "hidden md:flex" : "flex"
        }`}
      >
        {conversationId ? (
          <>
            {/* Active Room Header */}
            <header className="flex items-center justify-between px-4 py-3 bg-white border-b border-slate-100 shadow-xs shrink-0 z-10">
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => navigate("/account/chat")}
                  className="p-1 rounded-full text-slate-500 hover:bg-slate-100 transition md:hidden cursor-pointer"
                >
                  <ArrowLeftIcon className="w-5 h-5" />
                </button>

                <div className="relative">
                  {partner.avatar ? (
                    <img
                      src={partner.avatar}
                      alt={partner.name}
                      className="w-10 h-10 rounded-full object-cover border border-slate-200"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-500 to-indigo-600 flex items-center justify-center text-white text-sm font-extrabold shadow-xs">
                      {getInitials(partner.name)}
                    </div>
                  )}
                </div>

                <div className="flex flex-col min-w-0">
                  <h2 className="text-sm font-bold text-slate-800 truncate">
                    {partner.name}
                  </h2>
                  <span className="text-[11px] text-slate-500 truncate">
                    {partner.jobTitle && (
                      <span className="text-slate-400 mr-1.5 font-normal truncate">
                        {partner.jobTitle}
                      </span>
                    )}
                  </span>
                </div>
              </div>

              <div className="flex items-center">
                <button className="p-2 text-slate-500 hover:text-slate-700 rounded-full transition cursor-pointer">
                  <EllipsisVerticalIcon className="w-5 h-5" />
                </button>
              </div>
            </header>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 bg-slate-50">
              {loadingMsgs ? (
                <div className="flex flex-col items-center justify-center h-full space-y-2">
                  <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                  <p className="text-xs text-slate-400">Loading conversation...</p>
                </div>
              ) : Object.keys(messageGroups).length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center p-6 space-y-2">
                  <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-1">
                    <ChatBubbleLeftRightIcon className="w-7 h-7" />
                  </div>
                  <p className="font-bold text-slate-700 text-sm">Send a message</p>
                  <p className="text-xs text-slate-400 max-w-[200px]">
                    No messages in this chat yet. Say hello to get started!
                  </p>
                </div>
              ) : (
                Object.keys(messageGroups).map((dateKey) => (
                  <div key={dateKey} className="space-y-4">
                    {/* Date separator pill */}
                    <div className="flex justify-center my-4 sticky top-0 z-0">
                      <span className="bg-slate-200/80 backdrop-blur-xs text-slate-600 text-[10px] font-bold px-3 py-1 rounded-full shadow-xs">
                        {formatGroupHeader(dateKey)}
                      </span>
                    </div>

                    {/* Group Messages */}
                    {messageGroups[dateKey].map((msg) => {
                      const isMine = msg.sender_id === CURRENT_USER_ID;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${
                            isMine ? "items-end" : "items-start"
                          } w-full`}
                        >
                          <div
                            className={`relative max-w-[70%] px-4 py-2 text-sm shadow-xs transition-all duration-200 ${
                              isMine
                                ? "bg-blue-600 text-white rounded-[18px] rounded-br-none"
                                : "bg-white text-slate-900 border border-slate-200 rounded-[18px] rounded-bl-none"
                            }`}
                          >
                            <p className="leading-relaxed break-words whitespace-pre-wrap">
                              {msg.message}
                            </p>
                          </div>
                          
                          {/* Timestamp & Read Indicator */}
                          <div className="flex items-center gap-1 mt-1 mx-2 text-[10px] text-slate-400">
                            <span>{formatMessageTime(msg.created_at)}</span>
                            {isMine && (
                              <CheckIcon
                                className={`w-3 h-3 ${
                                  msg.is_seen ? "text-blue-500 font-bold" : "text-slate-350"
                                }`}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))
              )}

              {/* Typing indicator bubble */}
              {partnerTyping && (
                <div className="flex flex-col items-start w-full">
                  <div className="flex items-center space-x-1 bg-white border border-slate-200 px-4 py-2.5 rounded-[18px] rounded-bl-none shadow-xs">
                    <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                    <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                    <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Bar Footer */}
            <footer className="p-3 bg-white border-t border-slate-100 shadow-md shrink-0">
              <form onSubmit={handleSend} className="flex items-center space-x-2">
                <input
                  type="text"
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    handleTyping();
                  }}
                  placeholder="Type a message..."
                  className="flex-1 bg-slate-50 hover:bg-slate-100/70 focus:bg-white text-slate-800 placeholder-slate-400 text-sm rounded-full px-4 py-2.5 border border-slate-250 focus:border-blue-500 focus:outline-none transition-all duration-200"
                />

                <button
                  type="submit"
                  disabled={!text.trim()}
                  className="p-3 bg-blue-600 hover:bg-blue-700 hover:scale-105 active:scale-95 text-white rounded-full transition-all duration-200 shadow-sm disabled:opacity-40 disabled:hover:scale-100 cursor-pointer"
                >
                  <PaperAirplaneIcon className="w-4 h-4" />
                </button>
              </form>
            </footer>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-slate-50">
            <div className="w-16 h-16 bg-white border border-slate-200 text-blue-600 rounded-full flex items-center justify-center shadow-xs mb-4">
              <ChatBubbleLeftRightIcon className="w-8 h-8" />
            </div>
            <h3 className="font-bold text-slate-800 text-base">Select a conversation</h3>
            <p className="text-xs text-slate-400 max-w-sm mt-1 leading-relaxed">
              Choose a contact from the list on the left to review gig details and send messages.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}