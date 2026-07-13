import { motion } from "framer-motion";
import { useEffect, useState } from "react";

export const Scene3 = () => {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 400);
    const t2 = setTimeout(() => setPhase(2), 1200);
    const t3 = setTimeout(() => setPhase(3), 2000);
    const t4 = setTimeout(() => setPhase(4), 3000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, []);

  return (
    <motion.div
      className="absolute inset-0 flex items-center justify-center bg-primary overflow-hidden"
      initial={{ x: "100%" }}
      animate={{ x: "0%" }}
      exit={{ y: "-100%" }}
      transition={{ duration: 0.8, ease: [0.76, 0, 0.24, 1] }}
    >
      {/* Background Waves */}
      <motion.div 
        className="absolute inset-0 z-0 flex items-center justify-center opacity-30 mix-blend-multiply"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={phase >= 1 ? { scale: 1, opacity: 0.3 } : { scale: 0.8, opacity: 0 }}
        transition={{ duration: 1.5, ease: "easeOut" }}
      >
        <img 
          src={`${import.meta.env.BASE_URL}images/sound_waves.png`}
          alt="Sound waves"
          className="w-[120%] h-[120%] object-cover"
        />
      </motion.div>

      {/* Rotating Abstract Elements */}
      <div className="absolute inset-0 z-0 flex items-center justify-center">
        {[1, 2, 3].map((i) => (
          <motion.div
            key={i}
            className="absolute rounded-full border border-white/20"
            style={{ width: `${i * 30}vw`, height: `${i * 30}vw` }}
            animate={{ rotate: 360 }}
            transition={{ duration: 20 * i, repeat: Infinity, ease: "linear" }}
          />
        ))}
      </div>

      <div className="relative z-10 text-center max-w-5xl px-4 flex flex-col items-center">
        <motion.div
          className="w-24 h-24 rounded-2xl bg-white text-primary flex items-center justify-center mb-8 shadow-2xl"
          initial={{ scale: 0, rotate: -45 }}
          animate={phase >= 1 ? { scale: 1, rotate: 0 } : { scale: 0, rotate: -45 }}
          transition={{ type: "spring", stiffness: 200, damping: 15 }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
            <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
            <line x1="12" x2="12" y1="19" y2="22"/>
          </svg>
        </motion.div>

        <h2 className="text-6xl md:text-8xl font-extrabold text-white tracking-tighter leading-none mb-6">
          <motion.span 
            className="inline-block"
            initial={{ y: 50, opacity: 0 }}
            animate={phase >= 2 ? { y: 0, opacity: 1 } : { y: 50, opacity: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          >
            Ellerin Dolu mu?
          </motion.span>
        </h2>

        <motion.div 
          className="overflow-hidden mb-8"
          initial={{ height: 0 }}
          animate={phase >= 3 ? { height: "auto" } : { height: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        >
          <p className="text-3xl md:text-4xl font-semibold text-white/90 tracking-tight">
            Otomatik Algılama Modu Havlamayı Dinler.
          </p>
        </motion.div>

        <motion.div
          className="flex items-center gap-3 bg-white/10 backdrop-blur-md px-6 py-3 rounded-full border border-white/20"
          initial={{ opacity: 0, y: 20 }}
          animate={phase >= 4 ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
          transition={{ duration: 0.5 }}
        >
          <div className="w-3 h-3 rounded-full bg-green-400 animate-pulse" />
          <span className="text-white font-medium tracking-wide uppercase text-sm">Her Zaman Açık Koruma</span>
        </motion.div>
      </div>
    </motion.div>
  );
};