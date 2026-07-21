import { CheckIcon } from "@heroicons/react/24/solid";

export default function StepSidebar({ activeStep, scrollTo, refs }) {

  const steps = [
    { id: 1, label: "Job Details", ref: refs.step1Ref },
    { id: 2, label: "Workers", ref: refs.step2Ref },
    { id: 3, label: "Location", ref: refs.step3Ref },
    { id: 4, label: "Budget", ref: refs.step4Ref }
  ];

  return (
    <div className="fixed left-0 top-0 h-screen w-72 bg-white border-r p-6">

      <h2 className="text-lg font-bold text-blue-600 mb-10">
        Post Job
      </h2>

      <div className="space-y-10 relative">

        {/* vertical line */}
        <div className="absolute left-5 top-12 bottom-0 w-0.5 bg-gray-300"></div>

        {steps.map((step) => {

          const isDone = activeStep > step.id;
          const isActive = activeStep === step.id;

          return (
            <div
              key={step.id}
              onClick={() => scrollTo(step.ref, step.id)}
              className="flex items-center gap-4 cursor-pointer relative"
            >

              {/* circle */}
              <div className={`
                w-10 h-10 rounded-full flex items-center justify-center font-bold z-10
                transition
                ${isDone
                  ? "bg-green-500 text-white"
                  : isActive
                  ? "bg-blue-600 text-white"
                  : "bg-gray-300 text-gray-700"}
              `}>
                {isDone ? <CheckIcon className="w-5 h-5" /> : step.id}
              </div>

              {/* label */}
              <p className={`text-sm font-medium ${
                isActive ? "text-blue-600" : "text-gray-600"
              }`}>
                {step.label}
              </p>

            </div>
          );
        })}
        

      </div>

    </div>
  );
}