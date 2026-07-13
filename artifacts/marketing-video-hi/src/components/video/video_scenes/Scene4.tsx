import { motion } from "framer-motion";
import { useEffect, useState } from "react";

export const Scene4 = () => {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 300);
    const t2 = setTimeout(() => setPhase(2), 1000);
    const t3 = setTimeout(() => setPhase(3), 1500);
    const t4 = setTimeout(() => setPhase(4), 2200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, []);

  return (
    <motion.div
      className="absolute inset-0 flex items-center justify-center bg-slate-900"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ scale: 0.9, opacity: 0 }}
      transition={{ duration: 0.8 }}
    >
      <div className="absolute inset-0 w-full h-full">
        <motion.img 
          src={`${import.meta.env.BASE_URL}images/worker_safe.jpg`}
          alt="Relieved delivery worker"
          className="w-full h-full object-cover opacity-50"
          initial={{ scale: 1.2, x: "5%" }}
          animate={{ scale: 1, x: "0%" }}
          transition={{ duration: 5, ease: "easeOut" }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-900 via-slate-900/80 to-transparent" />
      </div>

      <div className="relative z-10 w-full max-w-6xl px-8 grid grid-cols-2 gap-12 items-center">
        <div className="flex flex-col gap-6">
          <motion.div
            className="w-16 h-16 rounded-full bg-accent flex items-center justify-center text-white mb-4"
            initial={{ scale: 0, rotate: -180 }}
            animate={phase >= 1 ? { scale: 1, rotate: 0 } : { scale: 0, rotate: -180 }}
            transition={{ type: "spring", stiffness: 200, damping: 15 }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/>
              <path d="m9 12 2 2 4-4"/>
            </svg>
          </motion.div>

          <h2 className="text-6xl font-extrabold text-white leading-tight tracking-tight">
            <motion.span 
              className="block"
              initial={{ opacity: 0, x: -30 }}
              animate={phase >= 2 ? { opacity: 1, x: 0 } : { opacity: 0, x: -30 }}
              transition={{ duration: 0.6 }}
            >
              रास्ता पूरा करें।
            </motion.span>
            <motion.span 
              className="block text-accent"
              initial={{ opacity: 0, x: -30 }}
              animate={phase >= 3 ? { opacity: 1, x: 0 } : { opacity: 0, x: -30 }}
              transition={{ duration: 0.6 }}
            >
              सुरक्षित रूप से।
            </motion.span>
          </h2>

          <motion.p
            className="text-2xl text-slate-300 font-medium max-w-md mt-4"
            initial={{ opacity: 0 }}
            animate={phase >= 4 ? { opacity: 1 } : { opacity: 0 }}
            transition={{ duration: 0.8 }}
          >
            12 भाषाओं में उपलब्ध। दुनिया भर के डाक और डिलीवरी वर्कर्स द्वारा भरोसेमंद।
          </motion.p>
        </div>

        {/* Floating Badges */}
        <div className="relative h-[400px]">
          {[
            { delay: 1.2, top: "10%", left: "20%", text: "फ्री टियर उपलब्ध", icon: "💎" },
            { delay: 1.6, top: "50%", left: "0%", text: "प्रीमियम ऑटो-डिटेक्ट", icon: "🚀" },
            { delay: 2.0, top: "80%", left: "30%", text: "कोई विज्ञापन नहीं (प्रीमियम)", icon: "🛡️" }
          ].map((badge, i) => (
            <motion.div
              key={i}
              className="absolute bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 flex items-center gap-4 shadow-xl"
              style={{ top: badge.top, left: badge.left }}
              initial={{ opacity: 0, y: 20, scale: 0.8 }}
              animate={phase >= 1 ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 20, scale: 0.8 }}
              transition={{ duration: 0.5, delay: badge.delay, type: "spring" }}
            >
              <div className="text-2xl">{badge.icon}</div>
              <div className="text-white font-semibold">{badge.text}</div>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );
};
