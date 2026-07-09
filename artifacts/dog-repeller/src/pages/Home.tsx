import React from 'react';
import { useAudioRepeller, SoundMode } from '../hooks/useAudioRepeller';
import { Volume2, Activity, ShieldAlert, Radio, Waves } from 'lucide-react';

const PRESETS = [
  { label: 'Valp', freq: 15000, desc: '15 kHz' },
  { label: 'Standard', freq: 18000, desc: '18 kHz' },
  { label: 'Intens', freq: 20000, desc: '20 kHz' },
];

export default function Home() {
  const {
    isActive,
    frequency,
    volume,
    mode,
    setFrequency,
    setVolume,
    setMode,
    toggleSound,
  } = useAudioRepeller();

  return (
    <div className="min-h-[100dvh] w-full bg-[#050505] flex justify-center selection:bg-primary/20 font-sans">
      <div className="w-full min-h-[100dvh] max-w-[420px] bg-background flex flex-col items-center px-6 py-10 shadow-[0_0_80px_rgba(0,0,0,0.8)] relative overflow-hidden">

        {/* Header */}
        <div className="text-center mt-6 w-full flex flex-col items-center">
          <ShieldAlert className="w-10 h-10 text-primary mb-3" strokeWidth={1.5} />
          <h1 className="text-4xl font-black tracking-tighter uppercase text-foreground mb-1 shadow-sm">
            HundStopp
          </h1>
          <p className="text-muted-foreground text-xs font-bold tracking-[0.2em] uppercase">
            Høyfrekvent hundefraskrekker
          </p>
        </div>

        {/* Main Button Area */}
        <div className="flex-1 flex flex-col items-center justify-center w-full relative">
          <div className="relative flex items-center justify-center">
            {isActive && (
              <>
                <div className="sonar-ring sonar-ring-1"></div>
                <div className="sonar-ring sonar-ring-2"></div>
              </>
            )}

            <button
              onClick={toggleSound}
              className={`
                relative z-10 w-64 h-64 rounded-full flex items-center justify-center
                transition-all duration-300 ease-in-out focus:outline-none
                ${isActive
                  ? 'bg-primary text-primary-foreground animate-btn-pulse shadow-[0_0_50px_rgba(255,183,3,0.3)]'
                  : 'bg-card text-foreground hover:bg-card/90 shadow-2xl border border-border'}
              `}
              aria-label={isActive ? "Stopp lyd" : "Start lyd"}
              data-testid="button-toggle-sound"
            >
              <div className="flex flex-col items-center gap-3">
                <Activity
                  className={`w-20 h-20 transition-opacity duration-300 ${isActive ? 'opacity-100' : 'opacity-40 text-muted-foreground'}`}
                  strokeWidth={isActive ? 3 : 2}
                />
                <span className={`text-4xl font-black uppercase tracking-widest ${isActive ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
                  {isActive ? "PÅ" : "AV"}
                </span>
              </div>
            </button>
          </div>

          <div className="mt-12 h-8 flex items-center justify-center">
            <span
              className={`text-lg font-bold tracking-wide transition-colors duration-300 ${isActive ? 'text-primary' : 'text-muted-foreground'}`}
              data-testid="text-status"
            >
              {isActive
                ? `${mode === 'pulse' ? 'Pulserer' : 'Sender'}: ${frequency / 1000} kHz`
                : 'Inaktiv'}
            </span>
          </div>
        </div>

        {/* Controls Area */}
        <div className="w-full space-y-6 bg-card/50 backdrop-blur-sm p-6 rounded-[24px] border border-border mb-6">

          {/* Mode Toggle */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground block">
              Modus
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['continuous', 'pulse'] as SoundMode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200 border
                    ${mode === m
                      ? 'bg-primary text-primary-foreground border-primary shadow-[0_0_12px_rgba(255,183,3,0.25)]'
                      : 'bg-card text-muted-foreground border-border hover:border-primary/40'}`}
                  data-testid={`button-mode-${m}`}
                >
                  {m === 'continuous'
                    ? <><Waves className="w-3.5 h-3.5" />Kontinuerlig</>
                    : <><Radio className="w-3.5 h-3.5" />Pulserende</>}
                </button>
              ))}
            </div>
          </div>

          {/* Frequency Presets */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground block">
              Forhåndsinnstillinger
            </label>
            <div className="grid grid-cols-3 gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.freq}
                  onClick={() => setFrequency(p.freq)}
                  className={`flex flex-col items-center py-2.5 px-2 rounded-xl text-center transition-all duration-200 border
                    ${frequency === p.freq
                      ? 'bg-primary text-primary-foreground border-primary shadow-[0_0_12px_rgba(255,183,3,0.25)]'
                      : 'bg-card text-muted-foreground border-border hover:border-primary/40'}`}
                  data-testid={`button-preset-${p.label.toLowerCase()}`}
                >
                  <span className="text-[11px] font-black uppercase tracking-wider">{p.label}</span>
                  <span className="text-[10px] font-bold opacity-70 mt-0.5">{p.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Frequency Slider */}
          <div className="space-y-1">
            <div className="flex justify-between items-end mb-2">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                Frekvens (manuell)
              </label>
              <span className="text-lg font-black text-primary font-mono tracking-tight" data-testid="text-frequency-value">
                {frequency / 1000} kHz
              </span>
            </div>
            <input
              type="range"
              min="15000"
              max="20000"
              step="100"
              value={frequency}
              onChange={(e) => setFrequency(Number(e.target.value))}
              aria-label="Frekvens"
              data-testid="slider-frequency"
            />
            <div className="flex justify-between text-[10px] text-muted-foreground/60 font-bold tracking-wider pt-1">
              <span>15 kHz</span>
              <span>20 kHz</span>
            </div>
          </div>

          {/* Volume Control */}
          <div className="space-y-1">
            <div className="flex justify-between items-end mb-2">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5" />
                Intensitet
              </label>
              <span className="text-lg font-black text-foreground font-mono tracking-tight" data-testid="text-volume-value">
                {volume}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Intensitet"
              data-testid="slider-volume"
            />
          </div>
        </div>

        {/* Info Footer */}
        <div className="mt-2 mb-4 w-full text-center px-2">
          <p className="text-[11px] text-muted-foreground/70 leading-relaxed font-medium">
            Telefonen sender høyfrekvente lyder (15–20 kHz) som hunder hører tydelig, men de fleste mennesker knapt oppfatter. Pulserende modus kan være mer effektivt for hardnakkede hunder. Rekkevidde: 5–10 meter.
          </p>
        </div>

      </div>
    </div>
  );
}
