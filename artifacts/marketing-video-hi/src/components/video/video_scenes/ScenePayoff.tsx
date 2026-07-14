import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState, useRef } from "react";

export const ScenePayoff = () => {
  const [phase, setPhase] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    // Phase 1: Device icon appears partway through the video
    const t1 = setTimeout(() => setPhase(1), 2500); 
    // Phase 2: Emits waves
    const t2 = setTimeout(() => setPhase(2), 3000); 
    // Phase 3: Text appears over the retreating dog
    const t3 = setTimeout(() => setPhase(3), 5500); 
    
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  // React applies the JSX `muted` prop as an attribute, but browsers key
  // autoplay eligibility off the live DOM *property*, which can lag behind
  // on first paint -- the native `autoPlay` attribute then fires its own
  // play attempt before React has caught up, gets blocked as "unmuted
  // autoplay", and some browsers latch that failure so later calls also
  // need a gesture. Fix: never rely on the `autoPlay` attribute, set the
  // `muted` property ourselves before calling `.play()`, and retry on
  // every plausible readiness signal plus the first interaction.
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = true;
    el.defaultMuted = true;

    let cancelled = false;
    const tryPlay = () => {
      if (cancelled) return;
      el.muted = true;
      el.play().catch(() => {});
    };

    tryPlay();
    el.addEventListener('loadedmetadata', tryPlay);
    el.addEventListener('canplay', tryPlay);

    const retryOnInteraction = () => tryPlay();
    window.addEventListener('pointerdown', retryOnInteraction);
    window.addEventListener('touchstart', retryOnInteraction);

    return () => {
      cancelled = true;
      el.removeEventListener('loadedmetadata', tryPlay);
      el.removeEventListener('canplay', tryPlay);
      window.removeEventListener('pointerdown', retryOnInteraction);
      window.removeEventListener('touchstart', retryOnInteraction);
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
      {/* Real Video Clip Container */}
      <div className="absolute inset-0 w-full h-full z-0">
        <video
          ref={videoRef}
          src={`${import.meta.env.BASE_URL}videos/dog_deterrent.mp4`}
          className="absolute inset-0 w-full h-full object-cover opacity-90"
          autoPlay
          muted
          playsInline
          preload="auto"
        />
        {/* Subtle gradient overlay to ensure text legibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
      </div>

      {/* Ultrasound waves over the video */}
      <div className="absolute top-[45%] left-1/2 flex items-center justify-center z-10" style={{ transform: 'translateX(-50%)' }}>
        <AnimatePresence>
          {phase >= 2 && (
            <>
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={`wave-${i}`}
                  className="absolute rounded-full border-[3px] border-white/80 mix-blend-overlay"
                  initial={{ width: 80, height: 80, opacity: 1, x: "-50%", y: "-50%" }}
                  animate={{ width: "120vw", height: "120vw", opacity: 0, x: "-50%", y: "-50%" }}
                  transition={{
                    duration: 1.8,
                    repeat: Infinity,
                    delay: i * 0.6,
                    ease: "easeOut",
                  }}
                  style={{ top: "50%", left: "50%" }}
                />
              ))}
            </>
          )}
        </AnimatePresence>

        {/* Device/App Indicator over the video */}
        <motion.div
          className="relative z-20 w-24 h-24 bg-white rounded-full flex items-center justify-center shadow-[0_0_50px_rgba(255,255,255,0.4)]"
          initial={{ y: 60, opacity: 0, scale: 0.5 }}
          animate={phase >= 1 ? { y: 0, opacity: 1, scale: 1 } : { y: 60, opacity: 0, scale: 0.5 }}
          transition={{ type: "spring", stiffness: 200, damping: 20 }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-primary">
            <path d="M11 5L6 9H2v6h4l5 4V5z"/>
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
          </svg>
        </motion.div>
      </div>

      {/* Success Text */}
      <div className="absolute bottom-[12%] left-0 w-full text-center z-30 px-4">
        <h2 className="text-5xl md:text-7xl font-extrabold text-white tracking-tight flex flex-col gap-3 items-center">
          <motion.span
            className="drop-shadow-lg"
            initial={{ opacity: 0, y: 20 }}
            animate={phase >= 3 ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          >
            यह काम करता है।
          </motion.span>
          <motion.span
            className="text-3xl md:text-5xl text-accent drop-shadow-md"
            initial={{ opacity: 0, y: 20 }}
            animate={phase >= 3 ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{ duration: 0.6, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
          >
            संपर्क की जरूरत नहीं।
          </motion.span>
        </h2>
      </div>
    </motion.div>
  );
};
