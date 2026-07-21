import {
  HiOutlineSearch,
  HiOutlineLocationMarker,
  HiOutlineAdjustments,
} from "react-icons/hi";
import { useAuth } from "../context/Usercontext";

const LOCATIONS = ["All", "Chennai", "Coimbatore", "Madurai", "Trichy", "Salem", "Tirunelveli"];

export default function SearchBar({
  searchTerm,
  setSearchTerm,
  location,
  setLocation,
  sortBy,
  setSortBy,
}) {
  const { user } = useAuth();

  return (
    <section className={`bg-slate-50 pb-6 border-b border-gray-200 md:py-6 ${user ? "pt-safe-top" : "pt-6"}`}>
      <div className="max-w-7xl mx-auto px-4">
        <div className="grid grid-cols-2 md:flex md:flex-row gap-3">

          {/* Search - Full width on mobile, middle expanding on desktop */}
          <div className="col-span-2 md:flex-1 bg-white border border-slate-200 shadow-sm rounded-xl px-4 py-3 flex items-center gap-3 order-1 md:order-2 transition-shadow focus-within:shadow-md focus-within:border-blue-300">
            <HiOutlineSearch className="text-xl text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Search jobs, services, workers..."
              className="w-full outline-none text-slate-700 placeholder-slate-400 text-sm md:text-base bg-transparent"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="text-slate-400 hover:text-slate-600 text-xl leading-none"
              >
                ×
              </button>
            )}
          </div>

          {/* Location - Half width on mobile, fixed width on desktop */}
          <div className="col-span-1 md:w-56 lg:w-64 bg-white border border-slate-200 shadow-sm rounded-xl px-3 md:px-4 py-3 flex items-center gap-2 order-2 md:order-1 transition-shadow hover:shadow-md">
            <HiOutlineLocationMarker className="text-xl text-blue-600 shrink-0" />
            <select
              className="w-full outline-none bg-transparent text-slate-700 cursor-pointer text-sm md:text-base truncate pr-2"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            >
              {LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc === "All" ? "All Locations" : loc}
                </option>
              ))}
            </select>
          </div>

          {/* Sort / Filter - Half width on mobile, fixed width on desktop */}
          <div className="col-span-1 md:w-52 lg:w-60 bg-white border border-slate-200 shadow-sm rounded-xl px-3 md:px-4 py-3 flex items-center gap-2 order-3 transition-shadow hover:shadow-md">
            <HiOutlineAdjustments className="text-xl text-slate-600 shrink-0" />
            <select
              className="w-full outline-none bg-transparent text-slate-700 cursor-pointer font-medium text-sm md:text-base truncate pr-2"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="latest">Latest First</option>
              <option value="salary_high">Salary: High → Low</option>
              <option value="salary_low">Salary: Low → High</option>
            </select>
          </div>

        </div>

        {/* Active filters indicator */}
        {(searchTerm || location !== "All" || sortBy !== "latest") && (
          <div className="mt-3 flex items-center gap-2 text-sm text-gray-500">
            <span>Filters:</span>
            {searchTerm && (
              <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                "{searchTerm}"
              </span>
            )}
            {location !== "All" && (
              <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                📍 {location}
              </span>
            )}
            {sortBy !== "latest" && (
              <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                Sort: {sortBy === "salary_high" ? "Salary ↓" : sortBy === "salary_low" ? "Salary ↑" : "Top Rated"}
              </span>
            )}
            <button
              onClick={() => {
                setSearchTerm("");
                setLocation("All");
                setSortBy("latest");
              }}
              className="ml-auto text-red-500 hover:text-red-700 font-medium"
            >
              Clear all
            </button>
          </div>
        )}
      </div>
    </section>
  );
}