import { motion } from "framer-motion";
import { useEffect, useState } from "react";

export const Scene1 = () => {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 500);
    const t2 = setTimeout(() => setPhase(2), 2000);
    const t3 = setTimeout(() => setPhase(3), 3500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  return (
    <motion.div
      className="absolute inset-0 flex items-center justify-center bg-secondary"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.1, filter: "blur(10px)" }}
      transition={{ duration: 0.8 }}
    >
      <div className="absolute inset-0 w-full h-full">
        <motion.img 
          src={`${import.meta.env.BASE_URL}images/dog_encounter.jpg`}
          alt="Delivery worker facing aggressive dog"
          className="w-full h-full object-cover opacity-40 mix-blend-overlay"
          initial={{ scale: 1.1, filter: "blur(5px)" }}
          animate={{ scale: 1, filter: "blur(0px)" }}
          transition={{ duration: 4, ease: "easeOut" }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-secondary via-secondary/50 to-transparent" />
      </div>

      <div className="relative z-10 max-w-4xl px-8 flex flex-col items-start w-full">
        <motion.div
          className="w-16 h-2 bg-primary mb-8"
          initial={{ scaleX: 0, originX: 0 }}
          animate={{ scaleX: phase >= 1 ? 1 : 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        />
        
        <h1 className="text-7xl font-extrabold text-white leading-tight tracking-tight">
          <motion.span 
            className="block"
            initial={{ y: 50, opacity: 0 }}
            animate={phase >= 1 ? { y: 0, opacity: 1 } : { y: 50, opacity: 0 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          >
            The route is long.
          </motion.span>
          <motion.span 
            className="block text-primary"
            initial={{ y: 50, opacity: 0 }}
            animate={phase >= 2 ? { y: 0, opacity: 1 } : { y: 50, opacity: 0 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
          >
            The danger is real.
          </motion.span>
        </h1>
        
        <motion.p 
          className="mt-6 text-2xl text-muted font-medium max-w-2xl"
          initial={{ opacity: 0, x: -20 }}
          animate={phase >= 3 ? { opacity: 1, x: 0 } : { opacity: 0, x: -20 }}
          transition={{ duration: 0.8 }}
        >
          Aggressive dogs shouldn't be part of the job description.
        </motion.p>
      </div>
    </motion.div>
  );
};