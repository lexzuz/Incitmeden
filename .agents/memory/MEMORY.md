# Memory Index

- [dog-repeller localStorage convention](dog-repeller-safe-storage.md) — all storage access must go through safeStorage.ts, not ad-hoc try/catch.

- [Audio node teardown must cover every ref](dog-repeller-audio-teardown.md) — a node-stop/disconnect block that lists refs by name (not a shared helper) will drift; new node groups get silently skipped and leak.
- [TWA/Android packaging from this container](twa-android-packaging.md) — Bubblewrap CLI crashes here (no TTY); use pwabuilder.com instead once the PWA has a live domain.
- [video-js scene insertion index drift](video-scene-insertion-index-drift.md) — inserting a scene mid-list can desync persistent-layer animations still keyed to raw numeric scene indices.
- [video-js embedded video autoplay](video-js-video-element-autoplay.md) — keep native autoPlay attribute AND reinforce with imperative .play()+muted in JS; removing autoPlay makes some browsers skip loading the clip entirely.
