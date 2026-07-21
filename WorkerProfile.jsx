import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import { getRatingsForWorker } from "../server/Jobserver";
import Navbar from "./Navbar";
import { 
  HiStar, 
  HiOutlineLocationMarker, 
  HiOutlineBriefcase, 
  HiOutlineClock, 
  HiArrowLeft,
  HiOutlineShieldCheck
} from "react-icons/hi";
import { StarIcon } from "@heroicons/react/24/solid";

export default function WorkerProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchWorkerData() {
      try {
        setLoading(true);
        // Fetch Profile
        const { data: profData, error: profErr } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", id)
          .maybeSingle();
        
        if (profErr) throw profErr;
        setProfile(profData);

        // Fetch Reviews (using existing helper)
        const reviewsData = await getRatingsForWorker(id);
        
        // Enriched reviews with hirer names
        const enrichedReviews = await Promise.all(
          reviewsData.map(async (rev) => {
            const { data: hirer } = await supabase
              .from("profiles")
              .select("full_name, avatar_url")
              .eq("id", rev.hirer_id)
              .maybeSingle();
            return { ...rev, hirer };
          })
        );
        
        setReviews(enrichedReviews);

      } catch (err) {
        console.error("Error fetching worker profile:", err);
      } finally {
        setLoading(false);
      }
    }
    if (id) fetchWorkerData();
  }, [id]);

  if (loading) return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <div className="flex items-center justify-center h-[60vh]">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    </div>
  );

  if (!profile) return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <div className="text-center py-20">
        <h2 className="text-2xl font-bold text-slate-800">Worker not found</h2>
        <button onClick={() => navigate(-1)} className="mt-4 text-blue-600 font-bold">Go Back</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      <Navbar />
      
      <div className="max-w-4xl mx-auto px-4 py-8">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-slate-500 hover:text-blue-600 font-bold mb-8 transition"
        >
          <HiArrowLeft /> Back
        </button>

        {/* Profile Card */}
        <div className="bg-white rounded-3xl p-8 shadow-sm border border-slate-100 mb-8">
          <div className="flex flex-col md:flex-row gap-8 items-center md:items-start">
            {/* Avatar */}
            <div className="w-32 h-32 rounded-3xl bg-blue-100 flex items-center justify-center text-4xl font-bold text-blue-600 shadow-inner overflow-hidden border-4 border-white ring-1 ring-slate-100">
              {profile.avatar_url ? (
                <img src={profile.avatar_url} alt={profile.full_name} className="w-full h-full object-cover" />
              ) : (
                profile.full_name?.charAt(0).toUpperCase()
              )}
            </div>

            <div className="flex-1 text-center md:text-left">
              <h1 className="text-3xl font-extrabold text-slate-900">{profile.full_name}</h1>
              <p className="text-blue-600 font-bold mt-1 text-lg">{profile.skills_or_company || "Professional Worker"}</p>
              
              <div className="flex flex-wrap justify-center md:justify-start gap-4 mt-6">
                <div className="flex items-center gap-1.5 bg-amber-50 text-amber-700 px-4 py-2 rounded-2xl border border-amber-100">
                  <StarIcon className="w-5 h-5" />
                  <span className="font-black text-lg">{profile.rating || "5.0"}</span>
                  <span className="text-xs font-bold opacity-60">({profile.reviews_count || 0} Reviews)</span>
                </div>
                <div className="flex items-center gap-1.5 bg-blue-50 text-blue-700 px-4 py-2 rounded-2xl border border-blue-100">
                  <HiOutlineShieldCheck className="w-5 h-5" />
                  <span className="font-bold">Verified Partner</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-8">
                <div className="flex items-start gap-3">
                  <HiOutlineLocationMarker className="text-slate-400 text-xl shrink-0" />
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Address</span>
                    <span className="text-slate-700 font-bold">{profile.address || "Chennai, Tamil Nadu"}</span>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <HiOutlineClock className="text-slate-400 text-xl shrink-0" />
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Experience</span>
                    <span className="text-slate-700 font-bold">{profile.experience || "Not specified"}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Reviews Section */}
        <div className="space-y-6">
          <h2 className="text-2xl font-extrabold text-slate-900 px-2">Recent Reviews</h2>
          
          {reviews.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-slate-100 text-slate-400 shadow-sm">
              No reviews yet for this worker.
            </div>
          ) : (
            <div className="grid gap-4">
              {reviews.map((rev) => (
                <div key={rev.id} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-500 overflow-hidden">
                        {rev.hirer?.avatar_url ? (
                          <img src={rev.hirer.avatar_url} className="w-full h-full object-cover" />
                        ) : (
                          rev.hirer?.full_name?.charAt(0) || "E"
                        )}
                      </div>
                      <div>
                        <p className="font-bold text-slate-800 text-sm">{rev.hirer?.full_name || "Employer"}</p>
                        <p className="text-[10px] text-slate-400 font-medium">{new Date(rev.created_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 bg-amber-50 px-2 py-1 rounded-lg">
                      <HiStar className="text-amber-500" />
                      <span className="text-xs font-black text-amber-700">{rev.rating}.0</span>
                    </div>
                  </div>
                  <p className="text-slate-600 text-sm leading-relaxed italic">"{rev.review || "Excellent work and very professional."}"</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
