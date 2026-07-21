import { createContext, useContext, useState, useEffect } from "react";

const PostJobContext = createContext();

const initialJobState = {
  title: "",
  description: "",
  company: "",
  startTime: "",
  endTime: "",
  endDate: "",
  category: "",
  workers: 1,
  skill: "",
  urgency: "Normal",
  location: "chennai",
  streetAddress: "",
  area: "",
  city: "Chennai",
  pincode: "",
  date: "",
  duration: "",
  budgetType: "fixed",
  budget: "",
  paymentMethod: "",
  paymentRelease: "",
  images: []
};

export function PostJobProvider({ children }) {
  const [job, setJob] = useState(() => {
    try {
      const saved = localStorage.getItem("getdone_job_draft");
      return saved ? JSON.parse(saved) : initialJobState;
    } catch {
      return initialJobState;
    }
  });

  const [errors, setErrors] = useState({});
  const [touchedSteps, setTouchedSteps] = useState({
    1: false,
    2: false,
    3: false,
    4: false
  });

  useEffect(() => {
    localStorage.setItem("getdone_job_draft", JSON.stringify(job));
  }, [job]);

  const resetJob = () => {
    setJob(initialJobState);
    setErrors({});
    setTouchedSteps({ 1: false, 2: false, 3: false, 4: false });
    localStorage.removeItem("getdone_job_draft");
  };

  return (
    <PostJobContext.Provider value={{ 
      job, 
      setJob, 
      errors, 
      setErrors, 
      touchedSteps, 
      setTouchedSteps,
      resetJob 
    }}>
      {children}
    </PostJobContext.Provider>
  );
}

export const usePostJob = () => useContext(PostJobContext);