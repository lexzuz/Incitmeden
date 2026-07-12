---
name: dog-repeller audio node teardown
description: Why the Web Audio node cleanup in useAudioRepeller must stay a single shared routine, not copies per call site.
---

`useAudioRepeller.ts` builds a Web Audio graph (oscillator, optional LFO, analyser, and — for wildlife
mode — a variable-length list of extra nodes in `extraNodesRef`). Every place that tears the graph
down (start-before-rebuild, explicit stop, unmount) needs to stop/disconnect the *same* full set of
refs.

**Why:** the cleanup block inside `startSound` was written by listing refs individually and omitted
`extraNodesRef`, while `stopSound` and the unmount effect both cleared it correctly. Result: every
restart while in wildlife mode (mode-change, watchdog rebuild, visibility/pageshow recovery) left the
previous bee-swarm oscillators + noise source running and layered a new set on top — an accumulating,
silent double-start that only showed up as compounding audio, never an error.

**How to apply:** when adding a new node type or ref to this hook, or reviewing similar record patterns
elsewhere, prefer one shared teardown function called from every site instead of parallel per-site
lists — a per-site list is exactly the shape of bug that caused this.
