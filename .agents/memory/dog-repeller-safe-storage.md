---
name: dog-repeller localStorage convention
description: All localStorage reads/writes in the dog-repeller app must go through src/utils/safeStorage.ts, not raw try/catch.
---

`artifacts/dog-repeller` centralizes every `localStorage` access through `safeStorage.getItem/setItem/removeItem`
(in `src/utils/safeStorage.ts`) instead of ad-hoc `try { localStorage... } catch {}` blocks scattered per call site.

**Why:** raw calls without try/catch throw in private/incognito browsing (notably older Safari) or when storage
is full/disabled. One call site (`i18n/translations.ts` language detection, which runs on every page load) had
no guard at all before this was fixed — an unguarded read on the hottest path would crash the whole app on
first load in those environments.

**How to apply:** when adding any new persisted preference/dismissal flag in this app, import `safeStorage` from
`utils/safeStorage.ts` rather than writing a new inline try/catch wrapper.
