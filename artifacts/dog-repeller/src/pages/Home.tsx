import React, { useState } from 'react';
import { useAudioRepeller, SoundMode } from '../hooks/useAudioRepeller';
import { useLanguage } from '../hooks/useLanguage';
import { LANG_META, type Lang } from '../i18n/translations';
import AudioMeter from '../components/AudioMeter';
import { Volume2, Activity, ShieldAlert, Radio, Waves, Globe } from 'lucide-react';

const LANGS = Object.keys(LANG_META) as Lang[];

export default function Home() {
  const { lang, setLang, t, isRTL } = useLanguage();
  const [showLangPicker, setShowLangPicker] = useState(false);

  const {
    isActive,
    frequency,
    volume,
    mode,
    setFrequency,
    setVolume,
    setMode,
    toggleSound,
    analyserRef,
  } = useAudioRepeller();

  const presets = [
    { label: t.puppy,    freq: 15000, desc: '15 kHz' },
    { label: t.standard, freq: 18000, desc: '18 kHz' },
    { label: t.intense,  freq: 20000, desc: '20 kHz' },
  ];

  return (
    <div
      className="min-h-[100dvh] w-full bg-[#050505] flex justify-center selection:bg-primary/20 font-sans"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <div className="w-full min-h-[100dvh] max-w-[420px] bg-background flex flex-col items-center px-6 py-10 shadow-[0_0_80px_rgba(0,0,0,0.8)] relative overflow-hidden">

        {/* Language picker button */}
        <div className="absolute top-4 right-4 z-20" style={isRTL ? { right: 'auto', left: '1rem' } : {}}>
          <button
            onClick={() => setShowLangPicker(v => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-card border border-border text-xs font-bold text-muted-foreground hover:border-primary/40 transition-all"
            aria-label="Select language"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{LANG_META[lang].flag}</span>
            <span>{LANG_META[lang].label}</span>
          </button>

          {showLangPicker && (
            <div className="absolute top-10 right-0 bg-card border border-border rounded-2xl shadow-2xl z-30 p-2 min-w-[160px]"
              style={isRTL ? { right: 'auto', left: 0 } : {}}>
              {LANGS.map(l => (
                <button
                  key={l}
                  onClick={() => { setLang(l); setShowLangPicker(false); }}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold transition-all text-left
                    ${lang === l
                      ? 'bg-primary text-primary-foreground'
                      : 'text-foreground hover:bg-card/80'}`}
                >
                  <span>{LANG_META[l].flag}</span>
                  <span>{LANG_META[l].label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Header */}
        <div className="text-center mt-6 w-full flex flex-col items-center">
          <ShieldAlert className="w-10 h-10 text-primary mb-3" strokeWidth={1.5} />
          <h1 className="text-4xl font-black tracking-tighter uppercase text-foreground mb-1">
            HundStopp
          </h1>
          <p className="text-muted-foreground text-xs font-bold tracking-[0.15em] uppercase text-center px-4">
            {t.subtitle}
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
              aria-label={isActive ? t.ariaStop : t.ariaStart}
            >
              <div className="flex flex-col items-center gap-3">
                <Activity
                  className={`w-20 h-20 transition-opacity duration-300 ${isActive ? 'opacity-100' : 'opacity-40 text-muted-foreground'}`}
                  strokeWidth={isActive ? 3 : 2}
                />
                <span className={`text-4xl font-black uppercase tracking-widest ${isActive ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
                  {isActive ? t.on : t.off}
                </span>
              </div>
            </button>
          </div>

          <div className="mt-8 flex flex-col items-center gap-1">
            <AudioMeter analyserRef={analyserRef} isActive={isActive} />
            <span className={`text-lg font-bold tracking-wide transition-colors duration-300 ${isActive ? 'text-primary' : 'text-muted-foreground'}`}>
              {isActive
                ? `${mode === 'pulse' ? t.pulsing : t.sending}: ${(frequency / 1000).toFixed(1)} kHz`
                : t.inactive}
            </span>
          </div>
        </div>

        {/* Controls Area */}
        <div className="w-full space-y-6 bg-card/50 backdrop-blur-sm p-6 rounded-[24px] border border-border mb-6">

          {/* Mode Toggle */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground block">
              {t.mode}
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
                >
                  {m === 'continuous'
                    ? <><Waves className="w-3.5 h-3.5" />{t.continuous}</>
                    : <><Radio className="w-3.5 h-3.5" />{t.pulse}</>}
                </button>
              ))}
            </div>
          </div>

          {/* Frequency Presets */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground block">
              {t.presets}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {presets.map((p) => (
                <button
                  key={p.freq}
                  onClick={() => setFrequency(p.freq)}
                  className={`flex flex-col items-center py-2.5 px-2 rounded-xl text-center transition-all duration-200 border
                    ${frequency === p.freq
                      ? 'bg-primary text-primary-foreground border-primary shadow-[0_0_12px_rgba(255,183,3,0.25)]'
                      : 'bg-card text-muted-foreground border-border hover:border-primary/40'}`}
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
                {t.frequency}
              </label>
              <span className="text-lg font-black text-primary font-mono tracking-tight">
                {(frequency / 1000).toFixed(1)} kHz
              </span>
            </div>
            <input
              type="range"
              min="15000"
              max="20000"
              step="100"
              value={frequency}
              onChange={(e) => setFrequency(Number(e.target.value))}
              aria-label={t.frequency}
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
                {t.volume}
              </label>
              <span className="text-lg font-black text-foreground font-mono tracking-tight">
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
              aria-label={t.volume}
            />
          </div>
        </div>

        {/* Info Footer */}
        <div className="mt-2 mb-4 w-full text-center px-2">
          <p className="text-[11px] text-muted-foreground/70 leading-relaxed font-medium">
            {t.info}
          </p>
        </div>

      </div>
    </div>
  );
}
