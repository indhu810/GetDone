import { useState, useEffect } from "react";
import JobCard from "./Jobfindcard";
import JobFindNav from "./Jobfindnavbar";
import Navbar from "./Navbar";
import { getJobs } from "../server/Jobserver";

export default function Jobfind() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [location, setLocation] = useState("All");
  const [sortBy, setSortBy] = useState("latest");

  useEffect(() => {
    async function fetchJobs() {
      try {
        const data = await getJobs();
        setJobs(data || []);
      } catch (error) {
        console.error("Error fetching jobs:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchJobs();
  }, []);

  // Client-side filter
  const filteredJobs = jobs.filter((job) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      !term ||
      (job.title && job.title.toLowerCase().includes(term)) ||
      (job.company && job.company.toLowerCase().includes(term)) ||
      (job.location && job.location.toLowerCase().includes(term)) ||
      (job.description && job.description.toLowerCase().includes(term));

    const matchesLocation =
      location === "All" ||
      (job.location && job.location.toLowerCase().includes(location.toLowerCase()));

    return matchesSearch && matchesLocation;
  });

  // Client-side sort
  const sortedJobs = [...filteredJobs].sort((a, b) => {
    if (sortBy === "salary_high") return (b.salary || 0) - (a.salary || 0);
    if (sortBy === "salary_low") return (a.salary || 0) - (b.salary || 0);
    // NOTE: removed job-level rating sorting — ratings are per-worker now
    // latest (default) — sort by created_at desc
    return new Date(b.created_at || 0) - new Date(a.created_at || 0);
  });

  return (
    <>
      <Navbar />
      <JobFindNav
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        location={location}
        setLocation={setLocation}
        sortBy={sortBy}
        setSortBy={setSortBy}
      />
      <JobCard jobs={sortedJobs} loading={loading} />
    </>
  );
}