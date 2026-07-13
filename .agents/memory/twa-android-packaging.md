---
name: TWA/Android packaging from this container
description: Why Bubblewrap CLI doesn't work here and what to use instead when wrapping a PWA as an Android app for Play Store.
---

Bubblewrap CLI (`@bubblewrap/cli`) cannot run in this Replit dev container: any
invocation (even `--help`) immediately prompts "install the JDK?" via
`inquirer`, which crashes with `ERR_USE_AFTER_CLOSE` because the shell has no
TTY. Installing a full JDK + Android SDK + Gradle toolchain here is also
heavy (multi-GB) and not worth provisioning just to run the CLI once.

**Use instead:** [pwabuilder.com](https://www.pwabuilder.com/) — a hosted
tool that reads a live PWA's manifest and generates a ready-to-upload Android
`.aab`/`.apk` entirely in the browser, no local JDK/Android SDK/Bubblewrap
needed. Point the user there once their PWA has a real public domain (the
tool needs to fetch the live manifest — it can't work against a placeholder
or the Replit dev preview domain for a final build).

**How to apply:** When a user wants their PWA wrapped as a native Android app
for Play Store distribution, prepare a `twa-manifest.json` blueprint (name,
package ID, icons, theme colors) from the existing PWA manifest as a
reference, then direct them to PWABuilder for the actual build once they have
a live domain — don't attempt to run Bubblewrap's build step in this
container.
