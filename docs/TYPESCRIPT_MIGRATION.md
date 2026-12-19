# TypeScript and Capacitor migration

The active app has moved from Flutter/Dart to React + TypeScript. Web, Android, and iOS share the interface in `src/`. Vite produces `dist/`; Capacitor embeds that bundle in `mobile/android` and `mobile/ios`.

## Database preservation

The existing Neon database, authentication accounts, owner mappings, private photo metadata, and Vercel Blob store are reused. No database migrations, imports, truncation, or data rewrites were performed for this migration. Existing API routes, authentication proof requirements, and ownership checks are unchanged. A read-only connection check confirmed the database, authentication, and recipe schema remain available.

## Feature parity

- Email signup/sign-in, Google sign-in, password recovery, email verification, password/email changes, account restoration, sign-out.
- Recipes and tags, search/status filtering, ordered ingredients and directions, version creation/editing/deletion, best versions, and side-by-side comparisons.
- Private camera/gallery photos, previews, version photo references, removal, limits, and cleanup of unsaved uploads.
- Notebook notes, tags, search, editing, and confirmed deletion.
- Individual text/PDF export and complete recipe/version/note JSON export.
- Desktop sidebar and phone navigation, accessible form labels, keyboard-operable dialogs, loading/error handling, and refresh on app resume.

Mobile credentials and pending OAuth verifiers use the secure-storage plugin, backed by Android Keystore/iOS Keychain. They are not saved in browser local storage. Native HTTP transports credentials in headers and sends uploaded photos as binary. Google uses the existing one-use PKCE handoff and `com.tweakapp://login` return route. The Android backup setting remains disabled.

## Verification

- TypeScript type checking and production Vite build passed.
- 19 existing backend/migration tests and 12 new frontend/native tests passed.
- Dependency audit reported zero vulnerabilities.
- Browser checks used an isolated, read-only synthetic fixture, with no database access: desktop recipes/details, PDF export, 390-pixel phone layout, and recipe editor.
- Android 2.0.0 (version code 2), application ID `com.tweak.myapp`, compiled successfully and passed release lint/signing checks. Its certificate SHA-256 exactly matched the previous Flutter APK. Output: `mobile/android/app/build/outputs/apk/release/app-release.apk`.
- The iOS Xcode project, Swift Package dependencies, bundle identity, camera/library descriptions, and sign-in return scheme are prepared. iOS compilation and signing require Xcode on a Mac and were not performed on Windows.

No Android device was attached. Real-device camera/gallery access, denied permissions, Google return, secure session persistence, sharing/export, recovery emails, and phone/computer synchronization remain final acceptance checks. Install the Android build as an update and sign in again; Flutter's local credential format is not carried into the Capacitor storage plugin.

## Deployment and rollback

Vercel now builds the web app with `npm run build`. Source/assets are allowlisted in `.vercelignore`; mobile projects, environment files, snapshots, signing keys, and the QA fixture are excluded. The public domain stays `https://tweak.joyceful-lee.com/` and the existing Vercel alias still works. A retirement worker at the old Flutter service-worker URL removes only Flutter's old caches so existing browsers can load the new interface.

The Flutter source and previous deployed build remain available for rollback. Rolling back the frontend does not require changing the database. No schema changes were made, so existing clients remain compatible with the API. See the root README for development, builds, and release commands.
