# incitmeden — Android/Play Store wrapper (TWA)

This folder holds the config blueprint for packaging incitmeden as an Android
app (Trusted Web Activity) for Google Play — used to reach Turkey and India,
where Android/Google Play dominates. It does **not** replace or modify the
PWA itself; the PWA at `artifacts/dog-repeller` keeps running exactly as
before.

## Why this isn't a finished .apk yet

Building the actual signed Android package requires a JDK + Android SDK +
Gradle toolchain. This Replit dev container can't run that non-interactively
(the Bubblewrap CLI needs a real terminal to prompt for JDK installation,
and the full Android SDK is a multi-gigabyte download not worth provisioning
here). It also needs a **live, public HTTPS domain** to read the real PWA
manifest and verify the Digital Asset Links — which we don't have yet since
incitmeden isn't published.

## What's ready now

- `twa-manifest.json` — the config Bubblewrap/PWABuilder needs: app name
  (`incitmeden`), short/launcher name (`incit-m`), theme colors, icons,
  package ID placeholder (`com.incitmeden.app`). Update the
  `REPLACE_WITH_REAL_DOMAIN.com` placeholders once the domain is live.
- The PWA's manifest (`vite.config.ts` → `VitePWA` block) already has the
  correct name, icons (192/512 + maskable), and theme color — these are
  what any TWA tool will read automatically from the live site.

## Recommended path once the domain is live (no local Android SDK needed)

1. Go to **[pwabuilder.com](https://www.pwabuilder.com/)**.
2. Enter the live incitmeden URL. It reads the manifest automatically.
3. Choose "Android" → it generates a ready-to-upload `.aab` (App Bundle) in
   the browser — no Java, no Android Studio, nothing installed locally.
4. Use the values from `twa-manifest.json` above (package ID, name) when
   PWABuilder asks for them, so branding stays consistent.
5. Upload the generated `.aab` to Google Play Console (requires your own
   $25 one-time developer account).

## Alternative: Bubblewrap CLI (only if you have a JDK 17 + Android Studio locally)

```bash
npx @bubblewrap/cli init --manifest https://REAL_DOMAIN.com/manifest.webmanifest
npx @bubblewrap/cli build
```

This produces the same kind of package but requires the toolchain on your
own machine — PWABuilder is simpler unless you already have Android dev
tools set up.

## Iran

Google Play isn't reachable there regardless of packaging (US sanctions
block the store, not the app). For Iran, host the same `.apk` file
(PWABuilder can also generate a plain APK, not just an AAB) as a direct
download link on the incitmeden website itself — no store needed.
