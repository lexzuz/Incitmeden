import { motion } from "framer-motion";
import { useEffect, useState } from "react";

export const Scene2 = () => {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 500);
    const t2 = setTimeout(() => setPhase(2), 1500);
    const t3 = setTimeout(() => setPhase(3), 2500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  return (
    <motion.div
      className="absolute inset-0 flex items-center justify-center bg-white"
      initial={{ clipPath: "circle(0% at 50% 50%)" }}
      animate={{ clipPath: "circle(150% at 50% 50%)" }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 1.2, ease: [0.76, 0, 0.24, 1] }}
    >
      <div className="absolute inset-0 overflow-hidden">
        <motion.div
          className="absolute right-0 top-0 w-3/4 h-full bg-slate-50 border-l border-slate-100"
          initial={{ x: "100%" }}
          animate={{ x: "0%" }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
        />
        {/* Abstract UI Phone Mockup */}
        <motion.div
          className="absolute right-[15%] top-1/2 -translate-y-1/2 w-72 h-[600px] bg-white rounded-[3rem] border-8 border-slate-800 shadow-2xl flex flex-col items-center justify-center p-8 overflow-hidden"
          initial={{ y: "100vh", rotate: 10 }}
          animate={phase >= 1 ? { y: "-50%", rotate: 0 } : { y: "100vh", rotate: 10 }}
          transition={{ type: "spring", stiffness: 100, damping: 20 }}
        >
          {/* Mock App UI */}
          <div className="w-full h-full flex flex-col items-center pt-10 relative">
            <div className="w-12 h-1 bg-slate-200 rounded-full mb-12 absolute top-0" />
            <motion.h2
              className="text-2xl font-bold text-slate-800 mb-2"
              initial={{ opacity: 0, y: -10 }}
              animate={phase >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: -10 }}
            >
              Ready to Deter
            </motion.h2>

            <motion.p
              className="text-sm text-slate-500 mb-16"
              initial={{ opacity: 0 }}
              animate={phase >= 2 ? { opacity: 1 } : { opacity: 0 }}
            >
              5-10m Range
            </motion.p>

            {/* The Big Button */}
            <motion.div
              className="w-48 h-48 rounded-full bg-primary flex items-center justify-center relative z-10 shadow-[0_0_40px_rgba(255,107,53,0.4)]"
              initial={{ scale: 0 }}
              animate={phase >= 2 ? { scale: 1 } : { scale: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 20, delay: 0.2 }}
            >
              <div className="w-40 h-40 rounded-full border-4 border-white/20 flex items-center justify-center">
                <span className="text-white font-bold text-3xl tracking-wide">EMIT</span>
              </div>

              {/* Pulse Rings */}
              {phase >= 3 && (
                <>
                  <motion.div
                    className="absolute inset-0 rounded-full border-2 border-primary"
                    animate={{ scale: [1, 2], opacity: [0.8, 0] }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: "easeOut" }}
                  />
                  <motion.div
                    className="absolute inset-0 rounded-full border-2 border-primary"
                    animate={{ scale: [1, 2], opacity: [0.8, 0] }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: "easeOut", delay: 0.5 }}
                  />
                </>
              )}
            </motion.div>
          </div>
        </motion.div>
      </div>

      <div className="relative z-10 w-full max-w-6xl px-8 flex justify-start">
        <div className="max-w-xl">
          <motion.div
            className="inline-block px-4 py-1 rounded-full bg-primary/10 text-primary font-bold text-sm tracking-widest uppercase mb-6"
            initial={{ opacity: 0, y: 20 }}
            animate={phase >= 1 ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{ duration: 0.5 }}
          >
            The Solution
          </motion.div>
          <h2 className="text-6xl font-extrabold text-slate-900 leading-tight tracking-tight">
            <motion.span
              className="block"
              initial={{ opacity: 0, x: -30 }}
              animate={phase >= 1 ? { opacity: 1, x: 0 } : { opacity: 0, x: -30 }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            >
              Point. Press.
            </motion.span>
            <motion.span
              className="block text-primary"
              initial={{ opacity: 0, x: -30 }}
              animate={phase >= 2 ? { opacity: 1, x: 0 } : { opacity: 0, x: -30 }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
            >
              Repel.
            </motion.span>
          </h2>
          <motion.p
            className="mt-6 text-xl text-slate-600 font-medium max-w-md leading-relaxed"
            initial={{ opacity: 0 }}
            animate={phase >= 2 ? { opacity: 1 } : { opacity: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
          >
            Emit a high-frequency 15-20kHz ultrasound that startles aggressive dogs without causing harm. Completely safe.
          </motion.p>
        </div>
      </div>
    </motion.div>
  );
};
