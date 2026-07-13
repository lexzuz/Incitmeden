# Memory Index

- [Audio node teardown must cover every ref](dog-repeller-audio-teardown.md) — a node-stop/disconnect block that lists refs by name (not a shared helper) will drift; new node groups get silently skipped and leak.
- [TWA/Android packaging from this container](twa-android-packaging.md) — Bubblewrap CLI crashes here (no TTY); use pwabuilder.com instead once the PWA has a live domain.
