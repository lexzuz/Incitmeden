import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useVideoPlayer } from '@/lib/video';

import { Scene1 } from './video_scenes/Scene1';
import { Scene2 } from './video_scenes/Scene2';
import { Scene3 } from './video_scenes/Scene3';
import { Scene4 } from './video_scenes/Scene4';
import { Scene5 } from './video_scenes/Scene5';

export const SCENE_DURATIONS = {
  problem: 5000,
  solution: 4500,
  autoDetect: 6000,
  safety: 5000,
  brand: 5000,
};

const SCENE_COMPONENTS: Record<string, React.ComponentType> = {
  problem: Scene1,
  solution: Scene2,
  autoDetect: Scene3,
  safety: Scene4,
  brand: Scene5,
};

const SCENE_KEYS = Object.keys(SCENE_DURATIONS);

export default function VideoTemplate({
  durations = SCENE_DURATIONS,
  loop = true,
  onSceneChange,
}: {
  durations?: Record<string, number>;
  loop?: boolean;
  onSceneChange?: (sceneKey: string) => void;
} = {}) {
  const { currentSceneKey } = useVideoPlayer({ durations, loop });

  useEffect(() => {
    onSceneChange?.(currentSceneKey);
  }, [currentSceneKey, onSceneChange]);

  const baseSceneKey = currentSceneKey.replace(/_r[12]$/, '');
  const sceneIndex = SCENE_KEYS.indexOf(baseSceneKey);
  const SceneComponent = SCENE_COMPONENTS[baseSceneKey];

  return (
    <div className="relative w-full h-screen overflow-hidden bg-secondary text-secondary-foreground font-sans flex items-center justify-center">
      {/* Persistent Background Layer */}
      <motion.div
        className="absolute inset-0 z-0 bg-gradient-to-br from-secondary via-[#0d2e7a] to-secondary"
        animate={{
          backgroundPosition: sceneIndex % 2 === 0 ? '0% 0%' : '100% 100%',
        }}
        transition={{ duration: 10, ease: 'linear', repeat: Infinity, repeatType: 'reverse' }}
      />

      {/* Persistent Brand Logo / Watermark */}
      <motion.div
        className="absolute top-8 left-12 z-50 flex items-center gap-2"
        initial={{ opacity: 0, y: -20 }}
        animate={{
          opacity: sceneIndex > 0 && sceneIndex < 4 ? 1 : 0,
          y: sceneIndex > 0 && sceneIndex < 4 ? 0 : -20,
        }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center font-bold text-white tracking-tighter shadow-lg">
          im
        </div>
        <span className="font-bold text-white tracking-tight text-xl opacity-80">incit-m</span>
      </motion.div>

      {/* Persistent Decorative Shapes */}
      <motion.div
        className="absolute w-[50vw] h-[50vw] rounded-full bg-primary/10 blur-[100px] pointer-events-none z-0"
        animate={{
          x: sceneIndex === 0 ? '50vw' : sceneIndex === 1 ? '-10vw' : sceneIndex === 2 ? '30vw' : sceneIndex === 3 ? '-20vw' : '50vw',
          y: sceneIndex === 0 ? '50vh' : sceneIndex === 1 ? '10vh' : sceneIndex === 2 ? '-10vh' : sceneIndex === 3 ? '60vh' : '50vh',
          scale: sceneIndex === 2 ? 1.5 : 1,
        }}
        transition={{ duration: 2, ease: [0.25, 1, 0.5, 1] }}
      />
      <motion.div
        className="absolute w-[40vw] h-[40vw] rounded-full bg-accent/20 blur-[80px] pointer-events-none z-0"
        animate={{
          x: sceneIndex === 0 ? '-10vw' : sceneIndex === 1 ? '60vw' : sceneIndex === 2 ? '-30vw' : sceneIndex === 3 ? '40vw' : '-10vw',
          y: sceneIndex === 0 ? '-10vh' : sceneIndex === 1 ? '50vh' : sceneIndex === 2 ? '60vh' : sceneIndex === 3 ? '-20vh' : '-10vh',
          scale: sceneIndex === 3 ? 1.5 : 1,
        }}
        transition={{ duration: 2.5, ease: [0.25, 1, 0.5, 1] }}
      />

      {/* Main Scene Content Container */}
      <div className="relative z-10 w-full h-full flex items-center justify-center">
        <AnimatePresence mode="popLayout">
          {SceneComponent && <SceneComponent key={currentSceneKey} />}
        </AnimatePresence>
      </div>
    </div>
  );
}
