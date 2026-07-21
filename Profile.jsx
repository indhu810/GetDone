import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import { useAuth } from "../context/Usercontext";
import { toast } from "react-hot-toast";
import {
  UserCircleIcon,
  PencilSquareIcon,
  CheckBadgeIcon,
  XCircleIcon,
  ArrowLeftIcon,
} from "@heroicons/react/24/outline";
import { getRatingsForWorker, getRatingsSummaryForWorkers } from "../server/Jobserver";
import Navbar from "./Navbar";
import Sidebar from "./Accountsidebar";

export default function Profile() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [ratingsSummary, setRatingsSummary] = useState(null);
  const [recentReviews, setRecentReviews] = useState([]);
  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    profession: "",
    experience: "",
    address: "",
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const fetchProfile = async () => {
    if (!user?.id) return;
    setLoading(true);

    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (error) {
      console.error("Profile fetch error:", error);
      toast.error("Unable to load your profile.");
      setLoading(false);
      return;
    }

    setProfile(data);
    // fetch aggregated rating summary and recent reviews for this worker (if ratings table exists)
    try {
      const summary = await getRatingsSummaryForWorkers([data.id]);
      setRatingsSummary(summary[data.id] || null);
    } catch (err) {
      // ignore if server helper or table not present yet
    }

    try {
      const reviews = await getRatingsForWorker(data.id);
      setRecentReviews(reviews || []);
    } catch (err) {
      // ignore if helper/table not present
    }
    setForm({
      full_name: data.full_name || "",
      phone: data.phone || "",
      profession: data.profession || "",
      experience: data.experience || "",
      address: data.address || "",
    });
    setLoading(false);
  };

  useEffect(() => {
    fetchProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const updateField = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.full_name.trim()) next.full_name = "Full Name is required.";
    if (!/^[0-9]{10}$/.test(form.phone)) next.phone = "Phone Number must be 10 digits.";
    if (!form.profession.trim()) next.profession = "Profession is required.";
    if (!form.experience.trim()) next.experience = "Experience is required.";
    if (!form.address.trim()) next.address = "Address is required.";
    return next;
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!user?.id) return;

    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);

    const payload = {
      full_name: form.full_name.trim(),
      phone: form.phone.trim(),
      profession: form.profession.trim(),
      experience: form.experience.trim(),
      address: form.address.trim(),
    };

    const { error } = await supabase
      .from("profiles")
      .update(payload)
      .eq("id", user.id);

    if (error) {
      console.error("Profile update error:", error);
      toast.error("Unable to save profile changes.");
      setSaving(false);
      return;
    }

    toast.success("Profile updated successfully.");
    await fetchProfile();
    setIsEditing(false);
    setSaving(false);
  };

  const handleCancel = () => {
    if (profile) {
      setForm({
        full_name: profile.full_name || "",
        phone: profile.phone || "",
        profession: profile.profession || "",
        experience: profile.experience || "",
        address: profile.address || "",
      });
    }
    setErrors({});
    setIsEditing(false);
  };


  if (loading) {
    return (
      <div className="flex flex-col h-screen overflow-hidden bg-slate-50">
        <Navbar />
        <div className="flex-grow overflow-hidden flex flex-col min-h-0">
          <div className="max-w-7xl w-full mx-auto grid grid-cols-1 md:grid-cols-12 gap-0 md:gap-6 p-0 md:p-6 overflow-hidden min-h-0 h-full">
            <div className="col-span-1 md:col-span-3 hidden md:block h-full overflow-hidden">
              <Sidebar />
            </div>
            <div className="col-span-1 md:col-span-9 bg-white rounded-none md:rounded-2xl border-0 md:border border-slate-100 p-6 overflow-y-auto h-full min-h-0 flex flex-col justify-center items-center">
              <div className="max-w-4xl w-full animate-pulse space-y-4">
                <div className="h-10 rounded-2xl bg-slate-200" />
                <div className="h-80 rounded-3xl bg-slate-200" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-slate-50">
      <Navbar />
      <div className="flex-grow overflow-hidden flex flex-col min-h-0">
        <div className="max-w-7xl w-full mx-auto grid grid-cols-1 md:grid-cols-12 gap-0 md:gap-6 p-0 md:p-6 overflow-hidden min-h-0 h-full">
          {/* Desktop Sidebar */}
          <div className="col-span-1 md:col-span-3 hidden md:block h-full overflow-hidden">
            <Sidebar />
          </div>

          {/* Main Content Area */}
          <div className="col-span-1 md:col-span-9 overflow-y-auto h-full min-h-0 pr-1 pb-8">
            <div className="space-y-4">

              {/* Back Button */}
              <button
                onClick={() => navigate(-1)}
                className="flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-blue-600 transition cursor-pointer select-none active:opacity-75 px-4 md:px-0 pt-2 md:pt-0"
              >
                <ArrowLeftIcon className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>

              {/* Profile Card Header */}
              <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-sm">
                <div className="h-28 bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-700 relative overflow-hidden">
                  {/* Decorative faint geometric blobs */}
                  <div className="absolute -top-6 -right-6 w-24 h-24 rounded-full bg-white/10 pointer-events-none" />
                  <div className="absolute -bottom-8 -left-8 w-32 h-32 rounded-full bg-white/5 pointer-events-none" />
                </div>
                
                <div className="px-6 pb-6 pt-0 relative flex flex-col md:flex-row md:items-end md:justify-between gap-4">
                  <div className="flex flex-col md:flex-row gap-4 items-start md:items-end">
                    {/* Avatar */}
                    <div className="w-20 h-20 rounded-2xl bg-blue-600 text-white font-black text-3xl flex items-center justify-center border-4 border-white shadow-md -mt-10 z-10 shrink-0 select-none">
                      {(profile?.full_name || user?.user_metadata?.name || "U").charAt(0).toUpperCase()}
                    </div>
                    
                    <div className="pt-2 md:pt-0">
                      <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mb-0.5">
                        Account Settings
                      </p>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h1 className="text-2xl font-extrabold text-slate-900 leading-tight">
                          {profile?.full_name || "Your Profile"}
                        </h1>
                        {profile?.profession && (
                          <span className="text-[10px] font-black text-blue-600 bg-blue-50 border border-blue-100/60 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                            {profile.profession}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 font-semibold mt-1 flex items-center gap-1.5">
                        <span>{profile?.email}</span>
                      </p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2.5 shrink-0 self-end md:self-auto">
                    {!isEditing ? (
                      <button
                        type="button"
                        onClick={() => setIsEditing(true)}
                        className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-blue-700 active:scale-[0.98] cursor-pointer"
                      >
                        <PencilSquareIcon className="h-4 w-4" />
                        Edit Profile
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleCancel}
                          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
                        >
                          <XCircleIcon className="h-4 w-4 text-slate-400" />
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleSave}
                          disabled={saving}
                          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                        >
                          <CheckBadgeIcon className="h-4 w-4" />
                          {saving ? "Saving..." : "Save Changes"}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Two Column Layout Grid */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                
                {/* Left: Details Form */}
                <div className="md:col-span-8 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-6">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">Profile Details</h2>
                    <p className="text-xs text-slate-400 mt-0.5">Your professional information visible on the platform.</p>
                  </div>
                  
                  <div className="grid gap-5 md:grid-cols-2">
                    <FieldRow
                      label="Full Name"
                      value={profile?.full_name || "Not provided"}
                      name="full_name"
                      editing={isEditing}
                      fieldValue={form.full_name}
                      onChange={updateField("full_name")}
                      error={errors.full_name}
                    />
                    <FieldRow
                      label="Phone Number"
                      value={profile?.phone || "Not provided"}
                      name="phone"
                      editing={isEditing}
                      fieldValue={form.phone}
                      onChange={updateField("phone")}
                      error={errors.phone}
                    />
                  </div>

                  <div className="border-t border-slate-100 pt-5">
                    <FieldRow
                      label="Profession"
                      value={profile?.profession || "Not provided"}
                      name="profession"
                      editing={isEditing}
                      fieldValue={form.profession}
                      onChange={updateField("profession")}
                      error={errors.profession}
                    />
                  </div>

                  <div className="border-t border-slate-100 pt-5 grid gap-5 md:grid-cols-2">
                    <FieldRow
                      label="Experience"
                      value={profile?.experience || "Not provided"}
                      name="experience"
                      editing={isEditing}
                      fieldValue={form.experience}
                      onChange={updateField("experience")}
                      error={errors.experience}
                      textarea
                    />
                    <FieldRow
                      label="Address / Location"
                      value={profile?.address || "Not provided"}
                      name="address"
                      editing={isEditing}
                      fieldValue={form.address}
                      onChange={updateField("address")}
                      error={errors.address}
                      textarea
                    />
                  </div>
                </div>

                {/* Right: Reviews & Ratings */}
                <div className="md:col-span-4 space-y-5">
                  {/* Aggregated Rating Card */}
                  <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">Rating Summary</h3>
                    {ratingsSummary ? (
                      <div className="flex items-center gap-4">
                        <div className="w-14 h-14 bg-amber-50 text-amber-500 rounded-2xl flex flex-col items-center justify-center border border-amber-100/60 shrink-0">
                          <span className="text-lg font-black leading-none">{ratingsSummary.avg}</span>
                          <span className="text-[9px] font-bold mt-1">⭐</span>
                        </div>
                        <div>
                          <p className="text-sm font-extrabold text-slate-800">Professional Score</p>
                          <p className="text-xs text-slate-400 mt-0.5">Based on {ratingsSummary.count} customer reviews</p>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs font-semibold text-slate-400 py-2">
                        No ratings available yet. Complete jobs to start receiving feedback.
                      </div>
                    )}
                  </div>

                  {/* Reviews List */}
                  <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">Recent Reviews</h3>
                    {recentReviews.length === 0 ? (
                      <div className="text-xs font-semibold text-slate-400 py-4 text-center">
                        No written reviews yet.
                      </div>
                    ) : (
                      <div className="space-y-3.5 max-h-[380px] overflow-y-auto pr-1">
                        {recentReviews.slice(0, 5).map((r) => (
                          <div key={r.id} className="p-3 bg-slate-50 border border-slate-100 rounded-xl space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-black text-amber-600 flex items-center gap-1">
                                {r.rating} ⭐
                              </span>
                              <span className="text-[10px] text-slate-400 font-semibold">
                                {new Date(r.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                              </span>
                            </div>
                            {r.review && <p className="text-xs text-slate-600 leading-normal font-medium">{r.review}</p>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

              </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function FieldRow({
  label,
  value,
  editing,
  fieldValue,
  onChange,
  error,
  textarea,
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">{label}</label>
      {editing ? (
        <div className="w-full">
          {textarea ? (
            <textarea
              value={fieldValue}
              onChange={onChange}
              rows={3}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/5 outline-none transition-all duration-150"
            />
          ) : (
            <input
              value={fieldValue}
              onChange={onChange}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/5 outline-none transition-all duration-150"
            />
          )}
          {error && <p className="mt-1 text-[10px] font-bold text-red-500">{error}</p>}
        </div>
      ) : (
        <div className="bg-slate-50/60 border border-slate-100 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-700 min-h-[42px] flex items-center">
          {value}
        </div>
      )}
    </div>
  );
}
