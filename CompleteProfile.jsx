import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { supabase } from "../supabaseClient";
import { useAuth } from "../context/Usercontext";
import { toast } from "react-hot-toast";
import Navbar from "./Navbar";
import { HiArrowLeft, HiOutlinePhone } from "react-icons/hi";

export default function CompleteProfile() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = location.state?.returnTo || "/account";

  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    profession: "",
    experience: "",
    address:""
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fetchedProfile, setFetchedProfile] = useState(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const fetchProfile = async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (error) {
        console.error("CompleteProfile fetch error:", error);
        toast.error("Unable to load your profile.");
        setLoading(false);
        return;
      }

      if (data) {
        setForm({
          full_name: data.full_name || "",
          phone: data.phone || "",
          profession: data.profession || "",
          experience: data.experience || "",
          address: data.address || ""
        });

        setFetchedProfile(data);

        if (data.profile_completed) {
          navigate(returnTo, { replace: true });
          return;
        }
      }

      setLoading(false);
    };

    fetchProfile();
  }, [user, navigate, returnTo]);

  const updateField = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.full_name.trim()) next.full_name = "Enter your full name.";
    if (!/^[0-9]{10}$/.test(form.phone)) {
  next.phone = "Enter a valid 10-digit phone number.";
}
    if (!form.profession.trim()) next.profession = "Enter your profession.";
    if (!form.experience.trim()) next.experience = "Describe your experience.";
    if (!form.address.trim()) next.address = "Enter your address.";
    return next;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate("/login");
      return;
    }

    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);

    try {
      // Build payload of fields we want to save.
      // Only include values that are non-empty to avoid writing nulls unnecessarily.
      const newValues = {
        full_name: form.full_name || undefined,
        phone: form.phone || undefined,
        profession: form.profession || undefined,
        experience: form.experience || undefined,
        role: "worker",
        address: form.address || undefined,
        profile_completed: true,
        completion_rate: "100%"
      };

      const cleanPayload = (obj) => {
        const out = {};
        Object.entries(obj).forEach(([k, v]) => {
          if (v !== undefined && v !== null) out[k] = v;
        });
        return out;
      };

      // If we previously fetched a profile, prefer explicit update; otherwise insert.
      // Clean initial payload
      let payload = cleanPayload(newValues);

      // Helper to attempt an operation and strip missing columns on PGRST204
      const attemptWithSchemaRetry = async (opFn) => {
        const maxAttempts = 6;
        let attempts = 0;
        let lastErr = null;
        while (attempts < maxAttempts) {
          attempts += 1;
          const { error } = await opFn(payload);
          if (!error) return null;
          lastErr = error;

          if (error.code === "PGRST204" && typeof error.message === "string") {
            // parse quoted tokens as column names and remove them from payload
            const missing = [];
            const re = /'([^']+)'/g;
            let m;
            while ((m = re.exec(error.message))) missing.push(m[1]);

            let removed = 0;
            missing.forEach((col) => {
              if (col in payload && col !== "id") {
                delete payload[col];
                removed += 1;
              }
            });

            if (removed === 0) break; // nothing to change
            continue; // retry with reduced payload
          }

          // RLS or other errors: return the error to caller
          return error;
        }
        return lastErr;
      };

      if (fetchedProfile && fetchedProfile.id) {
        // Update existing row
        const op = async (pl) => supabase.from("profiles").update(pl).eq("id", user.id);
        const err = await attemptWithSchemaRetry(op);
        if (err) {
          if (err.message && err.message.includes("row-level security")) {
            console.error("RLS error on update:", err);
            toast.error("Update blocked by database row-level security. Check profile RLS policies.");
          } else {
            console.error("Profile update error:", err);
            toast.error(err.message || "Failed to update your profile.");
          }
          throw err;
        }

        toast.success("Profile updated successfully.");
        navigate(returnTo, { replace: true });
      } else {
        // Insert new row
        payload = { id: user.id, email: user.email, ...payload };
        const op = async (pl) => supabase.from("profiles").insert(pl);
        const err = await attemptWithSchemaRetry(op);
        if (err) {
          if (err.message && err.message.includes("row-level security")) {
            console.error("RLS error on insert:", err);
            toast.error("Insert blocked by database row-level security. Check profile RLS policies (WITH CHECK).");
          } else {
            console.error("Profile insert error:", err);
            toast.error(err.message || "Failed to create your profile.");
          }
          throw err;
        }

        toast.success("Profile created successfully.");
        navigate(returnTo, { replace: true });
      }
    } catch (err) {
      console.error("CompleteProfile submit error:", err);
      toast.error(err.message || "Failed to save your profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
        <Navbar />
        <div className="flex-grow flex items-center justify-center">
          <div className="text-slate-500 text-lg font-medium animate-pulse">
            Loading profile...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-20">
      <Navbar />
      <div className="max-w-3xl mx-auto px-4 py-10">
        <button
          type="button"
          onClick={() => navigate(returnTo)}
          className="inline-flex items-center gap-2 text-slate-600 hover:text-blue-600 font-semibold mb-6"
        >
          <HiArrowLeft className="w-5 h-5" />
          Back
        </button>

        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm p-8">
          <div className="mb-8">
            <p className="text-sm uppercase tracking-[0.24em] text-blue-600 font-semibold">GetDone Profile</p>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
              Complete your worker profile
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Add the details employers need to hire you. Once completed, you can continue your job application.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Full Name</span>
                <input
                  value={form.full_name}
                  onChange={updateField("full_name")}
                  className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                  placeholder="Your full name"
                />
                {errors.full_name && <p className="mt-2 text-xs text-red-500">{errors.full_name}</p>}
              </label>

              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Phone</span>
                <input
                  value={form.phone}
                  onChange={updateField("phone")}
                  className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                  placeholder="WhatsApp or mobile number"
                />
                {errors.phone && <p className="mt-2 text-xs text-red-500">{errors.phone}</p>}
              </label>
            </div>

            <label className="block">
  <span className="text-sm font-semibold text-slate-700">
    Address
  </span>

  <textarea
    value={form.address}
    onChange={updateField("address")}
    rows={3}
    className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
    placeholder="Enter your complete address"
  />

  {errors.address && (
    <p className="mt-2 text-xs text-red-500">
      {errors.address}
    </p>
  )}
</label>

            <div className="grid gap-6 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Profession</span>
                <input
                  value={form.profession}
                  onChange={updateField("profession")}
                  className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                  placeholder="Carpenter, Electrician, Plumber..."
                />
                {errors.profession && <p className="mt-2 text-xs text-red-500">{errors.profession}</p>}
              </label>

              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Experience</span>
                <input
                  value={form.experience}
                  onChange={updateField("experience")}
                  className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                  placeholder="E.g. 4 years in masonry work"
                />
                {errors.experience && <p className="mt-2 text-xs text-red-500">{errors.experience}</p>}
              </label>
            </div>

            {/* Profile photo removed per request */}

            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => navigate(returnTo)}
                className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-2xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save and Continue"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
