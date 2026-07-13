---
name: video-js scene insertion index drift
description: Inserting a new scene into an existing video-js VideoTemplate.tsx can silently desync persistent-layer choreography (logo visibility, background blob positions) that was keyed to raw numeric scene indices.
---

When a video-js `VideoTemplate.tsx` uses persistent (outside-`AnimatePresence`) background/logo/decorative elements animated via `sceneIndex === N` ternary chains, inserting a new scene into the middle of `SCENE_DURATIONS`/`SCENE_COMPONENTS` shifts every later scene's index — but the ternary chains keep their old hardcoded numbers, so those scenes silently pick up the wrong persistent-layer animation (e.g. a logo that used to be visible during a scene disappears, or a background blob jumps to the wrong position).

**Why:** A design subagent asked to "add one new scene" naturally edits the scene list and the new scene's own component, but has no reason to touch or even notice unrelated index-based conditionals elsewhere in `VideoTemplate.tsx` — the bug is invisible from the diff.

**How to apply:** When adding/reordering scenes in a `video-js` artifact (yours or a subagent's), grep `VideoTemplate.tsx` for `sceneIndex ===` / `sceneIndex >` / `sceneIndex <` comparisons on persistent layers. Refactor them to a `Record<sceneKey, ...>` lookup keyed by scene name (with a sensible default) instead of raw index, so future insertions can't desync them. Apply the identical fix to every localized/duplicate copy of the same video artifact.
