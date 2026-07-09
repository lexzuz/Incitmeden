import { useEffect, useRef } from 'react';

interface Props {
  analyserRef: React.RefObject<AnalyserNode | null>;
  isActive: boolean;
}

const BAR_COUNT = 12;
const MIN_HZ = 15000;
const MAX_HZ = 20000;

export default function AudioMeter({ analyserRef, isActive }: Props) {
  const barsRef = useRef<(HTMLDivElement | null)[]>([]);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (!isActive) {
      barsRef.current.forEach(b => { if (b) b.style.height = '3px'; });
      cancelAnimationFrame(rafRef.current);
      return;
    }

    const analyser = analyserRef.current;
    if (!analyser) return;

    // Map bars to the exact 15–20 kHz frequency band
    const sampleRate = analyser.context.sampleRate;
    const binCount = analyser.frequencyBinCount; // fftSize / 2
    const hzPerBin = sampleRate / analyser.fftSize;

    const startBin = Math.max(0, Math.floor(MIN_HZ / hzPerBin));
    const endBin   = Math.min(binCount - 1, Math.floor(MAX_HZ / hzPerBin));
    const binsPerBar = Math.max(1, Math.floor((endBin - startBin) / BAR_COUNT));

    const dataArr = new Uint8Array(binCount);

    const animate = () => {
      analyserRef.current?.getByteFrequencyData(dataArr);

      barsRef.current.forEach((bar, i) => {
        if (!bar) return;
        const start = startBin + i * binsPerBar;
        const end   = Math.min(endBin, start + binsPerBar);
        let sum = 0;
        for (let b = start; b < end; b++) sum += dataArr[b];
        const avg = sum / (end - start); // 0–255
        const h = Math.max(3, Math.round((avg / 255) * 40));
        bar.style.height = `${h}px`;
      });

      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, [isActive, analyserRef]);

  return (
    <div className="flex items-end justify-center gap-[3px] h-10">
      {Array.from({ length: BAR_COUNT }).map((_, i) => (
        <div
          key={i}
          ref={el => { barsRef.current[i] = el; }}
          className="w-[5px] rounded-full"
          style={{
            height: '3px',
            backgroundColor: isActive ? 'rgb(255,183,3)' : 'rgba(255,255,255,0.15)',
            transition: 'background-color 0.3s',
          }}
        />
      ))}
    </div>
  );
}
