import { useEffect, useState, useRef } from "react";
import Step1 from "./PostJobStep1";
import Step2 from "./PostJobStep2";
import Step3 from "./PostJobStep3";
import Step4 from "./PostJobStep4";
import Navbar from "../components/Navbar";
import Sidebar from "./Sidebar";
import { usePostJob } from "../context/PostJobContext";
import { postJob } from "../server/Jobserver";
import { supabase } from "../supabaseClient";
import { useAuth } from "../context/Usercontext";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";
export default function PostJob() {
  const { 
    job, 
    errors, 
    setErrors, 
    touchedSteps, 
    setTouchedSteps, 
    resetJob 
  } = usePostJob();
const { user } = useAuth();
const navigate = useNavigate();

  const step1Ref = useRef(null);
  const step2Ref = useRef(null);
  const step3Ref = useRef(null);
  const step4Ref = useRef(null);
  const containerRef = useRef(null);

  const [activeStep, setActiveStep] = useState(1);

  // VALIDATION LOGIC
  const validateStep1 = () => {
    const stepErrors = {};
    if (!job.title || !job.title.trim()) {
      stepErrors.title = "Job Title is required";
    }
    if (!job.description || !job.description.trim()) {
      stepErrors.description = "Job Description is required";
    } else if (job.description.trim().length < 20) {
      stepErrors.description = "Description must be at least 20 characters";
    }
    if (!job.category || !job.category.trim()) {
      stepErrors.category = "Category is required";
    }
    return stepErrors;
  };

  const validateStep2 = () => {
    const stepErrors = {};
    if (!job.skill || !job.skill.trim()) {
      stepErrors.skill = "Skill Type is required";
    }
    if (!job.workers || job.workers < 1) {
      stepErrors.workers = "At least 1 worker is required";
    }
    if (!job.urgency) {
      stepErrors.urgency = "Urgency level is required";
    }
    return stepErrors;
  };

  const validateStep3 = () => {
    const stepErrors = {};
    if (!job.streetAddress || !job.streetAddress.trim()) {
      stepErrors.streetAddress = "Street Address is required";
    }
    if (!job.area || !job.area.trim()) {
      stepErrors.area = "Area / Locality is required";
    }
    if (!job.city || !job.city.trim()) {
      stepErrors.city = "City is required";
    }
    if (!job.pincode || !job.pincode.trim()) {
      stepErrors.pincode = "Pincode is required";
    } else if (!/^\d{6}$/.test(job.pincode.trim())) {
      stepErrors.pincode = "Pincode must be exactly 6 digits";
    }
    if (!job.date) {
      stepErrors.date = "Start Date is required";
    } else {
      const selectedDate = new Date(job.date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (selectedDate < today) {
        stepErrors.date = "Start Date must be today or in the future";
      }
    }
    if (!job.endDate) {
      stepErrors.endDate = "End Date is required";
    }
    if (!job.startTime) {
      stepErrors.startTime = "Start Time is required";
    }
    if (!job.endTime) {
      stepErrors.endTime = "End Time is required";
    }
    return stepErrors;
  };

  const validateStep4 = () => {
    const stepErrors = {};
    if (!job.budgetType) {
      stepErrors.budgetType = "Payment model is required";
    }
    if (job.budgetType !== "bid") {
      if (!job.budget || !job.budget.trim()) {
        stepErrors.budget = "Budget is required";
      } else if (isNaN(Number(job.budget)) || Number(job.budget) <= 0) {
        stepErrors.budget = "Budget must be a valid positive number";
      }
    }
    if (!job.paymentMethod) {
      stepErrors.paymentMethod = "Payment Method is required";
    }
    if (!job.paymentRelease) {
      stepErrors.paymentRelease = "Payment Release is required";
    }
    return stepErrors;
  };

  // Run dynamic validation on values changes (only for steps already attempted/touched)
  useEffect(() => {
    const step1Errs = touchedSteps[1] ? validateStep1() : {};
    const step2Errs = touchedSteps[2] ? validateStep2() : {};
    const step3Errs = touchedSteps[3] ? validateStep3() : {};
    const step4Errs = touchedSteps[4] ? validateStep4() : {};

    setErrors({
      ...step1Errs,
      ...step2Errs,
      ...step3Errs,
      ...step4Errs
    });
  }, [job, touchedSteps]);

  // SCROLL TO TARGET STEP (WITH VALIDATION CHECKS)
  const scrollTo = (ref, targetStep) => {
    const priorSteps = [];
    for (let i = 1; i < targetStep; i++) {
      priorSteps.push(i);
    }

    const step1Errs = priorSteps.includes(1) ? validateStep1() : {};
    const step2Errs = priorSteps.includes(2) ? validateStep2() : {};
    const step3Errs = priorSteps.includes(3) ? validateStep3() : {};
    const step4Errs = priorSteps.includes(4) ? validateStep4() : {};

    const accumulatedErrors = {
      ...step1Errs,
      ...step2Errs,
      ...step3Errs,
      ...step4Errs
    };

    const newTouched = { ...touchedSteps };
    priorSteps.forEach(stepNum => {
      newTouched[stepNum] = true;
    });
    setTouchedSteps(newTouched);
    setErrors(accumulatedErrors);

    if (Object.keys(accumulatedErrors).length > 0) {
      setTimeout(() => {
        const container = containerRef.current;
        if (container) {
          const firstInvalid = container.querySelector(".border-red-500, select.border-red-500, textarea.border-red-500");
          if (firstInvalid) {
            firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
            firstInvalid.focus();
          }
        }
      }, 100);
      return;
    }

    setActiveStep(targetStep);
    if (containerRef.current && ref.current) {
      const offset = ref.current.offsetTop - 24;
      containerRef.current.scrollTo({
        top: offset < 0 ? 0 : offset,
        behavior: "smooth"
      });
    }
  };

  // SUBMIT FORM
  const submitForm = async () => {
  const allErrors = {
    ...validateStep1(),
    ...validateStep2(),
    ...validateStep3(),
    ...validateStep4()
  };

  setTouchedSteps({ 1: true, 2: true, 3: true, 4: true });
  setErrors(allErrors);

  if (Object.keys(allErrors).length > 0) {
    const fieldToStep = {
      title: 1, description: 1, category: 1,
      skill: 2, workers: 2, urgency: 2,
      streetAddress: 3, area: 3, city: 3, pincode: 3,
      date: 3, endDate: 3, startTime: 3, endTime: 3,
      budgetType: 4, budget: 4, paymentMethod: 4, paymentRelease: 4
    };

    const firstField = Object.keys(allErrors)[0];
    const targetStep = fieldToStep[firstField] || 1;
    const stepRefs = { 1: step1Ref, 2: step2Ref, 3: step3Ref, 4: step4Ref };
    const targetRef = stepRefs[targetStep];

    setActiveStep(targetStep);

    setTimeout(() => {
      if (containerRef.current && targetRef?.current) {
        const offset = targetRef.current.offsetTop - 24;
        containerRef.current.scrollTo({
          top: offset < 0 ? 0 : offset,
          behavior: "smooth"
        });
      }
      setTimeout(() => {
        const container = containerRef.current;
        if (container) {
          const firstInvalid = container.querySelector(".border-red-500, select.border-red-500, textarea.border-red-500");
          if (firstInvalid) {
            firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
            firstInvalid.focus();
          }
        }
      }, 300);
    }, 100);
    return;
  }
  function formatTime(time) {
  if (!time) return "";

  const [hours, minutes] = time.split(":");

  const date = new Date();
  date.setHours(hours);
  date.setMinutes(minutes);

  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function calculateDuration(startTime, endTime) {
  if (!startTime || !endTime) return null;

  const start = new Date(`2000-01-01T${startTime}`);
  const end = new Date(`2000-01-01T${endTime}`);

  const totalMinutes = (end - start) / (1000 * 60);

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (minutes === 0) {
    return `${hours} hours`;
  }

  return `${hours}h ${minutes}m`;
}

const time =
  job.startTime && job.endTime
    ? `${formatTime(job.startTime)} - ${formatTime(job.endTime)}`
    : null;

const duration = calculateDuration(
  job.startTime,
  job.endTime
);

const combinedAddress = `${job.streetAddress.trim()}, ${job.area.trim()}, ${job.city.trim()} - ${job.pincode.trim()}`;

const payload = {
    title: job.title,
    description: job.description,
    location: combinedAddress,
    company: job.company || "Individual Employer",
    workersNeeded: job.workers,
    jobtype: job.skill,
    startDate: job.date,
    user_id: user?.id,

    salary: Number(job.budget),

    paymentmodel: job.budgetType,
    paymentmethod: job.paymentMethod,
    paymentreleaseinfo: job.paymentRelease,
    time,
    duration,

    status: "Hiring (Active)",
    

    fulladdress: combinedAddress,

    responsibilities: job.responsibilities
  ? job.responsibilities
      .split("\n")
      .filter(item => item.trim() !== "")
  : [],

    requirements: job.requirements
  ? job.requirements
      .split("\n")
      .filter(item => item.trim() !== "")
  : [],

    bidstats: {
      lowestBid: 0,
      averageBid: 0,
      highestBid: 0,
      totalApplications: 0
    },
   
    createdat: new Date().toISOString()
  };

  try {
    const result = await postJob(payload);
    console.log("Saved:", result);

    toast.success("Job Posted Successfully!");
    console.log("Navigating to: /account/posted-jobs");
    navigate("/account/posted-jobs");
    resetJob();
    setActiveStep(1);
    
  } catch (err) {
    console.error(err);
    toast.error("Failed to post job");
  }
};


  useEffect(() => {
    const handleScroll = () => {
      if (!containerRef.current) return;
      const y = containerRef.current.scrollTop;

      const s2 = step2Ref.current?.offsetTop || 0;
      const s3 = step3Ref.current?.offsetTop || 0;
      const s4 = step4Ref.current?.offsetTop || 0;

      let currentStep = 1;
      if (y >= s4 - 200) currentStep = 4;
      else if (y >= s3 - 200) currentStep = 3;
      else if (y >= s2 - 200) currentStep = 2;

      let allowedStep = 1;
      if (Object.keys(validateStep1()).length === 0) {
        allowedStep = 2;
        if (Object.keys(validateStep2()).length === 0) {
          allowedStep = 3;
          if (Object.keys(validateStep3()).length === 0) {
            allowedStep = 4;
          }
        }
      }

      setActiveStep(Math.min(currentStep, allowedStep));
    };

    const container = containerRef.current;
    if (container) {
      container.addEventListener("scroll", handleScroll);
    }
    return () => {
      if (container) {
        container.removeEventListener("scroll", handleScroll);
      }
    };
  }, []);

  return (
    <>
      <Navbar />
      <div className="h-[calc(100vh-64px)] md:h-[calc(100vh-80px)] bg-gradient-to-br from-slate-50 via-white to-blue-50/20 flex flex-col md:flex-row overflow-hidden pt-safe-top md:pt-0">

        {/* SIDEBAR */}
        <Sidebar
          activeStep={activeStep}
          scrollTo={scrollTo}
          refs={{ step1Ref, step2Ref, step3Ref, step4Ref }}
          stepValidity={{
            1: Object.keys(validateStep1()).length === 0,
            2: Object.keys(validateStep2()).length === 0,
            3: Object.keys(validateStep3()).length === 0,
            4: Object.keys(validateStep4()).length === 0,
          }}
        />

        {/* CONTENT */}
        <div
          ref={containerRef}
          className="flex-1 px-4 py-10 md:px-16 md:py-20 pb-28 md:pb-20 space-y-20 h-full overflow-y-auto relative scroll-smooth bg-transparent"
        >
          <div ref={step1Ref}>
            <Step1 goNext={() => scrollTo(step2Ref, 2)} />
          </div>

          <div ref={step2Ref}>
            <Step2 goNext={() => scrollTo(step3Ref, 3)} />
          </div>

          <div ref={step3Ref}>
            <Step3 goNext={() => scrollTo(step4Ref, 4)} />
          </div>

          <div ref={step4Ref}>
            <Step4 onSubmit={submitForm} />
          </div>
        </div>

      </div>
    </>
  );
}