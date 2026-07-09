import { useRef, useState, useCallback, useEffect } from 'react';

export function useAudioRepeller() {
  const [isActive, setIsActive] = useState(false);
  const [frequency, setFrequency] = useState(18000);
  const [volume, setVolume] = useState(80);

  const audioContextRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);

  const stopSound = useCallback(() => {
    if (oscillatorRef.current) {
      oscillatorRef.current.stop();
      oscillatorRef.current.disconnect();
      oscillatorRef.current = null;
    }
    setIsActive(false);
  }, []);

  const startSound = useCallback((frequencyHz: number, volumePct: number) => {
    if (!audioContextRef.current) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      audioContextRef.current = new AudioContextClass();
    }
    
    const ctx = audioContextRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    // Stop any existing oscillator
    if (oscillatorRef.current) {
      oscillatorRef.current.stop();
      oscillatorRef.current.disconnect();
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequencyHz, ctx.currentTime);
    gain.gain.setValueAtTime(volumePct / 100, ctx.currentTime);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start();
    
    oscillatorRef.current = osc;
    gainNodeRef.current = gain;
    setIsActive(true);
  }, []);

  const toggleSound = useCallback(() => {
    if (isActive) {
      stopSound();
    } else {
      startSound(frequency, volume);
    }
  }, [isActive, frequency, volume, startSound, stopSound]);

  // Update frequency and volume smoothly when they change
  useEffect(() => {
    if (isActive && audioContextRef.current && oscillatorRef.current && gainNodeRef.current) {
      const ctx = audioContextRef.current;
      oscillatorRef.current.frequency.setValueAtTime(frequency, ctx.currentTime);
      gainNodeRef.current.gain.setValueAtTime(volume / 100, ctx.currentTime);
    }
  }, [frequency, volume, isActive]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (oscillatorRef.current) {
        try {
          oscillatorRef.current.stop();
          oscillatorRef.current.disconnect();
        } catch (e) {
          // Ignore errors
        }
      }
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
      }
    };
  }, []);

  return {
    isActive,
    frequency,
    volume,
    setFrequency,
    setVolume,
    toggleSound,
    stopSound
  };
}
