import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";

export const ScenePayoff = () => {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 600); // Device/Icon appears
    const t2 = setTimeout(() => setPhase(2), 1200); // Emits waves
    const t3 = setTimeout(() => setPhase(3), 3200); // Dog walks away
    const t4 = setTimeout(() => setPhase(4), 4200); // Text appears
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, []);

  return (
    <motion.div
      className="absolute inset-0 flex items-center justify-center bg-slate-950 overflow-hidden"
      initial={{ y: "100%" }}
      animate={{ y: "0%" }}
      exit={{ opacity: 0, scale: 1.05 }}
      transition={{ duration: 0.8, ease: [0.76, 0, 0.24, 1] }}
    >
      {/* Background glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-blue-900/30 via-transparent to-transparent opacity-80" />

      {/* The Dog Image Container */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[55%] w-[80vw] h-[80vw] max-w-[800px] max-h-[800px]">
        <AnimatePresence mode="wait">
          {phase < 3 ? (
            <motion.img
              key="dog-barking"
              src={`${import.meta.env.BASE_URL}images/dog_barking.png`}
              className="absolute inset-0 w-full h-full object-contain drop-shadow-[0_20px_50px_rgba(0,0,0,0.6)]"
              initial={{ scale: 0.85, opacity: 0, y: 40 }}
              animate={{ scale: 1.05, opacity: 1, y: 0 }}
              exit={{ scale: 1.15, opacity: 0, filter: "blur(12px)", transition: { duration: 0.4 } }}
              transition={{ duration: 3.5, ease: "easeOut" }}
            />
          ) : (
            <motion.img
              key="dog-walking"
              src={`${import.meta.env.BASE_URL}images/dog_walking_away.png`}
              className="absolute inset-0 w-full h-full object-contain drop-shadow-xl"
              initial={{ scale: 1.05, opacity: 0, filter: "blur(12px)", y: 0 }}
              animate={{ scale: 0.75, opacity: 0.5, y: -40 }}
              transition={{ duration: 3, ease: "easeOut" }}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Ultrasound waves */}
      <div className="absolute bottom-[20%] left-1/2 flex items-center justify-center z-10" style={{ transform: 'translateX(-50%)' }}>
        <AnimatePresence>
          {phase >= 2 && phase < 3 && (
            <>
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={`wave-${i}`}
                  className="absolute rounded-full border-[3px] border-white/60"
                  initial={{ width: 80, height: 80, opacity: 1, x: "-50%", y: "-50%" }}
                  animate={{ width: "120vw", height: "120vw", opacity: 0, x: "-50%", y: "-50%" }}
                  transition={{
                    duration: 1.2,
                    repeat: Infinity,
                    delay: i * 0.4,
                    ease: "easeOut",
                  }}
                  style={{ top: "50%", left: "50%" }}
                />
              ))}
            </>
          )}
        </AnimatePresence>

        {/* Device/App Indicator */}
        <motion.div
          className="relative z-20 w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-[0_0_50px_rgba(255,255,255,0.2)]"
          initial={{ y: 60, opacity: 0, scale: 0.5 }}
          animate={phase >= 1 ? { y: 0, opacity: 1, scale: 1 } : { y: 60, opacity: 0, scale: 0.5 }}
          transition={{ type: "spring", stiffness: 200, damping: 20 }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-primary">
            <path d="M11 5L6 9H2v6h4l5 4V5z"/>
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
          </svg>
        </motion.div>
      </div>

      {/* Success Text */}
      <div className="absolute bottom-[10%] left-0 w-full text-center z-30">
        <h2 className="text-5xl md:text-7xl font-extrabold text-white tracking-tight flex flex-col gap-2 items-center">
          <motion.span
            initial={{ opacity: 0, y: 20 }}
            animate={phase >= 4 ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          >
            यह काम करता है।
          </motion.span>
          <motion.span
            className="text-3xl md:text-5xl text-accent"
            initial={{ opacity: 0, y: 20 }}
            animate={phase >= 4 ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{ duration: 0.6, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
          >
            संपर्क की जरूरत नहीं।
          </motion.span>
        </h2>
      </div>
    </motion.div>
  );
};
