---
name: video-js embedded <video> autoplay reliability
description: How to make an embedded <video> element reliably autoplay muted inside a video-js scene, across browsers/mobile, without a visible play button.
---

For an embedded `<video>` clip inside a video-js scene (e.g. a real-footage clip composited into an animated scene), relying on only the JSX `autoPlay` attribute is not reliable enough — on some mobile browsers the clip stays frozen on frame 1 until the user taps play, while surrounding Framer Motion/CSS animation in the same scene plays fine (only `<video>` elements are affected).

**Why:** React applies the `muted` prop as an attribute slightly out of sync with the native `autoPlay` attribute's own play attempt, and some mobile browsers (data-saver mode, certain Android/iOS builds) defer loading/playing a `<video>` element entirely unless there's an explicit autoplay hint *and* a JS-driven `.play()` call. Removing `autoPlay` entirely to "fix" this makes it worse — some browsers then never even fetch/decode the video, so it disappears completely instead of just pausing on frame 1.

**How to apply:** Keep the native `autoPlay muted playsInline preload="auto"` attributes on the `<video>` AND reinforce with imperative JS: in a `useEffect`, set `el.muted = true` (and `el.defaultMuted = true`) then call `el.play()`, retrying on `loadedmetadata`, `canplay`, and the first `pointerdown`/`touchstart` anywhere on the page as a safety net. Do this in the scene component itself — never touch `src/lib/video/hooks.ts` (`startRecording`/`stopRecording`), which the export/recording pipeline depends on exactly as-is.
