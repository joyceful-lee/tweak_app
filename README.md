# Tweak

A recipe notebook for web, Android, and iOS. The active app is **React + TypeScript**, built with Vite and packaged for mobile with Capacitor. Website: https://tweak.joyceful-lee.com/.

## Architecture

- Shared interface and API client: src/.
- Android project: mobile/android/; iOS project: mobile/ios/.
- Existing Vercel API: api/ and server/ (JavaScript ES modules).
- Existing Neon PostgreSQL, Neon Auth, and private Vercel Blob storage are reused. This frontend migration requires **no database migrations or data transfer**.
- The earlier Flutter source remains in lib/, android/, ios/ and the other platform folders for reference and rollback. It is no longer the active web/mobile build.

## Develop and test

Use Node.js 22.12+ and npm. Run npm ci, then npm run build.

For local work, run npm run dev:api (reads ignored .env.local) and npm run dev in separate terminals. Vite proxies /api to the local API on port 8080. Real-account sign-in also requires that exact local origin in Neon Auth. Never put database credentials in VITE_ variables: those are public client configuration.

- npm run typecheck
- npm test — backend/migration tests
- npm run test:frontend — React workflows and web/native transport tests
- npm run test:all — both suites
- npm audit

For an isolated visual check, npm run build then node scripts/qa/preview.mjs --fixtures. Open http://127.0.0.1:4173/. This read-only synthetic fixture never connects to the database and is excluded from deployment.

## Mobile builds

Run npm run mobile:sync after every frontend change. It rebuilds dist/ and copies the same bundle into both native projects.

Android requires JDK 21 and Android SDK 36. Open mobile/android/ in Android Studio, or run its Gradle wrapper with assembleRelease. Version 2.0.0 uses application ID com.tweak.myapp, preserving the earlier Android identity. If android/key.properties exists, the build reuses that local signing configuration; otherwise it uses the same Android debug signing identity as earlier local builds. Store distribution still requires your release signing setup. No keystore or password is committed.

The Android output is mobile/android/app/build/outputs/apk/release/app-release.apk. Install as an update and sign in again; Flutter secure-storage credentials are not copied into the new storage plugin. Your server-side account and recipes remain intact.

On a Mac, npm ci, npm run mobile:sync, then npm run mobile:ios. Select your Apple team and build/sign using Xcode. This Windows workspace cannot validate or sign an iOS release. The generated iOS project includes the camera/library usage descriptions and com.tweakapp login URL scheme.

## Deploy

Vercel builds with npm run build and serves dist/. The existing Node API and production credentials stay connected. Only the frontend source, public assets, API/server modules, and package manifests are uploaded; mobile signing material, environment files, migration snapshots, and QA fixtures are excluded.

Use vercel deploy --prod --skip-domain, check the staged deployment, then promote it. Both https://tweak.joyceful-lee.com and https://tweak-recipes.vercel.app stay supported.

## Features and security

To choose the visible area of a cropped photo, edit its recipe version and select **Adjust framing** below the photo. Drag the preview or use the horizontal and vertical sliders, choose **Use this framing**, then save the recipe version. Each version keeps its own framing, which is used in recipe cards and photo previews without changing the original image.

Open Settings by selecting the account control at the bottom of the sidebar. On phones, use the Account control beside Recipes and Notebook.

Recipes include ordered ingredients/directions, version creation and editing, best versions, status/tag filtering, side-by-side version comparisons, and private photos. Notebook notes support editing and tags. Export individual recipes as text/PDF and the collection as JSON; JSON contains photo references rather than image binaries.

Web sessions use HttpOnly cookies. Mobile sessions and pending OAuth verifiers use secure device storage; native HTTP calls keep credentials out of URLs. Google returns through the existing one-use, PKCE-bound handoff. Photo uploads support camera and gallery, up to 10 photos per version and 4 MB per JPEG/PNG/WebP. Unsaved uploads are cleaned up when possible.

Before release on physical devices, verify camera/gallery permissions, Google return links, secure session persistence, email delivery, sharing/PDF export, sign-out, and cross-device sync. No physical device was attached during this workspace build. For imported-account setup and the earlier data migration, see docs/REMAINING_SETUP.md and docs/NEON_MIGRATION.md.
