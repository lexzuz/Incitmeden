---
name: Audio node teardown must cover every ref
description: Why the dog-repeller audio hook uses one shared teardown/recovery function instead of per-call-site copies
---

## Rule
Any place that stops/rebuilds the Web Audio graph (oscillator, LFO, analyser, wildlife-mode extra nodes) or recovers from AudioContext suspension must go through a single shared function, never a duplicated inline block.

**Why:** Three near-identical "stop and disconnect every node" blocks (stopSound, startSound, unmount cleanup) and four near-identical "resume + rebuild" blocks (watchdog, visibilitychange, pageshow, onstatechange) previously drifted out of sync — one copy silently missed clearing wildlife-mode extra nodes, causing a node leak that only surfaced as accumulating background audio, not an error.

**How to apply:** In `artifacts/dog-repeller/src/hooks/useAudioRepeller.ts`, node cleanup goes through `teardownAudioNodes()` and interruption recovery goes through `attemptRecovery()` (which always restores `activeModeRef.current`, never the user-selected `mode`, since bark auto-detect can override the sounding mode independently of the selector). When adding a new audio node type or a new interruption source, extend these shared functions rather than adding another parallel copy.
