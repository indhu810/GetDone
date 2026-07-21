import step1Img from "../assets/step1-phone(1)(1).png";
import step2Img from "../assets/step2-phone(2)(1).png";
import step3Img from "../assets/step3-phone(1).png";

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="py-10 sm:py-20 bg-white">
      <div className="max-w-6xl mx-auto px-6">

        {/* Section Header */}
        <div className="mb-10 sm:mb-20">
          <p className="text-blue-600 font-bold uppercase tracking-wider mb-2 text-xs sm:text-sm">
            How GetDone Works
          </p>

          <h2 className="text-2xl sm:text-4xl md:text-5xl font-black text-slate-900 max-w-3xl leading-tight">
            Hire Workers or Find Work in 3 Simple Steps
          </h2>
        </div>

        {/* Step 1 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-16 items-center mb-16 sm:mb-24">
          <div>
            <p className="text-5xl sm:text-8xl font-black text-slate-200">
              01
            </p>

            <h3 className="text-xl sm:text-3xl font-extrabold text-slate-900 mt-2 mb-3">
              Choose Your Goal
            </h3>

            <p className="text-sm sm:text-lg text-slate-500 leading-relaxed">
              Need skilled workers for a task or looking for work
              opportunities? With a single account, you can hire
              professionals or offer your services to nearby customers.
            </p>
          </div>

          <div className="relative w-full flex justify-center items-center py-6 md:py-0">
            <div className="absolute w-40 h-40 md:w-80 md:h-80 bg-blue-50 rounded-full z-0"></div>
            <div className="absolute w-32 h-32 md:w-64 md:h-64 bg-blue-100 rounded-full z-1"></div>

            {/* Phone Image */}
            <img
              src={step1Img}
              alt="Choose Your Goal"
              className="relative z-10 w-28 md:w-56 object-contain"
            />
          </div>
        </div>

        {/* Step 2 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-16 items-center mb-16 sm:mb-24">
          <div className="relative flex justify-center items-center order-2 md:order-1 py-6 md:py-0">
            {/* Outer Circle */}
            <div className="absolute w-40 h-40 md:w-80 md:h-80 bg-blue-50 rounded-full z-0"></div>
            <div className="absolute w-32 h-32 md:w-64 md:h-64 bg-blue-100 rounded-full z-1"></div>

            {/* Phone Image */}
            <img
              src={step2Img}
              alt="Connect With Professionals"
              className="relative z-10 w-28 md:w-56 object-contain"
            />
          </div>

          <div className="order-1 md:order-2">
            <p className="text-5xl sm:text-8xl font-black text-slate-200">
              02
            </p>

            <h3 className="text-xl sm:text-3xl font-extrabold text-slate-900 mt-2 mb-3">
              Connect With The Right People
            </h3>

            <p className="text-sm sm:text-lg text-slate-500 leading-relaxed">
              Receive bids from professionals, compare ratings and reviews,
              chat directly, and choose the best match for your needs.
            </p>
          </div>
        </div>

        {/* Step 3 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-16 items-center">
          <div>
            <p className="text-5xl sm:text-8xl font-black text-slate-200">
              03
            </p>

            <h3 className="text-xl sm:text-3xl font-extrabold text-slate-900 mt-2 mb-3">
              Get The Job Done
            </h3>

            <p className="text-sm sm:text-lg text-slate-500 leading-relaxed">
              Manage bookings, track progress, complete secure payments,
              and leave reviews after successful completion of the work.
            </p>
          </div>

          <div className="relative flex justify-center items-center py-6 md:py-0">
            <div className="absolute w-40 h-40 md:w-80 md:h-80 bg-blue-50 rounded-full z-0"></div>
            <div className="absolute w-32 h-32 md:w-64 md:h-64 bg-blue-100 rounded-full z-1"></div>

            {/* Phone Image */}
            <img
              src={step3Img}
              alt="Get The Job Done"
              className="relative z-10 w-28 md:w-56 object-contain"
            />
          </div>
        </div>

      </div>
    </section>
  );
}