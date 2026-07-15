---
name: Bark detector must reject already-loud ambient sound
description: TV/traffic already playing when auto-detect starts must not be mistaken for a bark; only a spike against the room's own recent ambient level should count.
---

`useBarkDetector.ts`'s frequency-band ratio check (mid-band vs low-band energy) alone is not enough to
reject a TV or other continuous mid-range sound a few meters away — TV dialogue/effects sit in the same
500–1500 Hz band as a bark and can stay loud for many seconds, eventually satisfying a static
threshold+ratio check on its own.

**Why:** a user reported the app auto-triggering on ordinary TV audio 3 m away — confirmed the detector was
treating "loud enough, right frequency band" as sufficient, with no requirement that the sound actually be a
*spike* relative to whatever's already ambient in the room.

**Fix, in order of importance:**
1. A ~1 s calibration window on `startListening()` that samples the loudest level seen and seeds the noise
   floor immediately — otherwise a TV already blaring when the app starts gets judged against a floor of ~0.
2. After calibration, a slow-adapting EMA noise floor (only updates while not mid-bark) — a bark must exceed
   `floor × NOISE_FLOOR_SPIKE_RATIO`, not just an absolute threshold.

**Sensitivity presets (threshold / spikeDelta):**
- low: 80 / 55 — loud outdoor environments (traffic, garage, market)
- medium: 60 / 40 — default
- high: 35 / 22 — phone in pocket / muffled mic

**Wind filter:** bark-band avg / high-band (2–4 kHz) avg must be ≥ 1.1. Broadband wind raises both bands equally; real barks concentrate in 500–1500 Hz.

**Mic-too-weak warning:** if micLevel < 0.02 for 15 s while listening → show banner. Catches covered mic / face-down phone.

**How to apply:** any future change to the detection heuristic must preserve "spike relative to recent
ambient", not just "loud + right frequency band" — a constant/continuous loud source must never trigger on
its own merits. Test fixtures for this hook must simulate a genuine quiet→loud transition (not constant loud
data from frame one) or they cannot exercise this discrimination at all.
