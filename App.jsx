import React, { useEffect } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { supabase } from "./supabaseClient";
import { Toaster } from "react-hot-toast";
import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";

import Home from "./components/Home";
import Jobfind from "./components/Jobfind";
import Jobdetail from "./components/Jobdetail";
import Applications from "./components/ApplicationPage";
import Account from "./components/Account";
import Notification from "./components/Notification";
import MyPostedJobs from "./components/MyPostedJobs";
import SavedJobs from "./components/SavedJobs";
import AccountDashboard from "./components/AccountDashboard";
import Chat from "./pages/Chat";
import PostJobLayout from "./Postjob/PostJobLayout";
import Login from "./components/Login";
import ForgotPassword from "./components/ForgotPassword";
import ResetPassword from "./components/ResetPassword";
import ScrollToHash from "./components/ScrollToHash";
import { PostJobProvider } from "./context/PostJobContext";
import Register from "./components/Register";
import CompleteProfile from "./components/CompleteProfile";
import Profile from "./components/Profile";
import Wallet from "./components/Wallet";
import ProtectedRoute from "./components/ProtectedRoute";
import MobileBottomNavbar from "./components/MobileBottomNavbar";
import WorkerProfile from "./components/WorkerProfile";
import AdminRoute from "./components/AdminRoute";
import AdminDashboard from "./pages/AdminDashboard";
import SplashScreen from "./components/SplashScreen";
import { useAuth } from "./context/Usercontext";
import "./index.css";

export default function App() {
  const { user, loading } = useAuth();
  // PROFILE FUNCTION
  const createProfileIfNotExists = async (user) => {
    if (!user) return;

    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (data) return;

    // Create a minimal profile row without assuming extra columns exist
    // in the remote schema. We avoid writing `completion_rate` or
    // `profile_completed` here. Do not set a hardcoded rating.
    const { error } = await supabase.from("profiles").insert({
      id: user.id,
      email: user.email,
      full_name: user.user_metadata?.name || "User",
      role: "worker",
      jobs_posted: 0,
    });

    if (error) {
      console.log("Profile insert error:", error);
    }
  };

  // ✅ GLOBAL AUTH LISTENER (IMPORTANT FIX)
  useEffect(() => {
    const { data: listener } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        const user = session?.user;

        if (user) {
          await createProfileIfNotExists(user);
        }
      }
    );

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  // ✅ DEEP LINK LISTENER FOR OAUTH REDIRECTS ON MOBILE
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const handleDeepLink = async (event) => {
      // event.url looks like: com.getdone.app://login#access_token=xxx&refresh_token=yyy
      try {
        const parsedUrl = new URL(event.url.replace("com.getdone.app://", "https://localhost/"));
        const hash = parsedUrl.hash;
        if (hash) {
          const params = new URLSearchParams(hash.slice(1));
          const accessToken = params.get("access_token");
          const refreshToken = params.get("refresh_token");

          if (accessToken && refreshToken) {
            const { error } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (!error) {
              // Successfully authenticated, redirect page to /account
              window.location.href = "/account";
            }
          }
        }
      } catch (err) {
        console.error("Deep link handler error:", err);
      }
    };

    CapApp.addListener("appUrlOpen", handleDeepLink);

    return () => {
      CapApp.removeAllListeners();
    };
  }, []);

  const location = useLocation();
  const isAuthPage = ["/login", "/register", "/complete-profile"].includes(location.pathname);

  if (loading) {
    return <SplashScreen />;
  }

  return (
    <PostJobProvider>
      <Toaster position="top-right" reverseOrder={false} />
      <ScrollToHash />

      <div className="flex flex-col min-h-screen">
        <div className="flex-grow">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/job-find" element={<Jobfind />} />
            <Route path="/job-find/:id" element={<Jobdetail />} />

            <Route
              path="/account"
              element={
                <ProtectedRoute>
                  <Account />
                </ProtectedRoute>
              }
            >
              <Route index element={<AccountDashboard />} />
              <Route path="application" element={<Applications />} />
              <Route path="notification" element={<Notification />} />
              <Route path="chat" element={<Chat />} />
              <Route path="chat/:conversationId" element={<Chat />} />
              <Route path="posted-jobs" element={<MyPostedJobs />} />
              <Route path="saved-jobs" element={<SavedJobs />} />
            </Route>

            <Route
              path="/post-job"
              element={
                <ProtectedRoute>
                  <PostJobLayout />
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/register" element={<Register />} />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/complete-profile"
              element={
                <ProtectedRoute>
                  <CompleteProfile />
                </ProtectedRoute>
              }
            />
            <Route path="/worker-profile/:id" element={<WorkerProfile />} />
            <Route
              path="/wallet"
              element={
                <ProtectedRoute>
                  <Wallet />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <AdminDashboard />
                </AdminRoute>
              }
            />
          </Routes>
        </div>
        {!isAuthPage && <MobileBottomNavbar />}
      </div>
    </PostJobProvider>
  );
}