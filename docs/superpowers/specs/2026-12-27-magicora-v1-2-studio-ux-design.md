# MAGiCORA v1.2 Design Spec: Studio Photoshoot Try-On, Crop & AI Outfit Split, and Zero-Friction UX

**Date:** 2026-12-27
**Status:** Ready for Owner Approval
**Target Release:** v1.2 Studio Polish & Effortless UX

---

## 1. Intent & Why

After real-world testing of v1.1 on mobile, four friction points stood out:

1. **Try-On outputs kept the user's messy background and casual mirror framing**, instead of looking like a clean fashion studio photoshoot.
2. **Adding clothes from full-outfit photos was slow**, because users could not crop a single piece out of a full-body photo.
3. **Uploading clothes piece by piece felt tedious**, especially when a user already has full-outfit photos in their gallery that contain 3 to 5 pieces at once.
4. **Too many taps stood between opening the app and seeing an outfit result**, which hurts adoption for low-effort ("lazy") users who only care about fast, high-quality outfit results.

**Who this serves:** Two private users on mobile (`360 x 800`), bilingual English (LTR) and Arabic (RTL), hosted on Firebase Spark free tier with zero paid backend.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Standardized white-studio photoshoot look for every Try-On**, whether using the user's real photo (auto-cleaned background) or a built-in Studio Model.
- **Instant Try-On without uploading a personal photo**, using proportion-matched Studio Models (`gender` + `heightCm` + `weightKg`) with a 1-tap switcher (`My Photo` / `Studio Model`) in Magic Mirror.
- **Manual interactive Crop tool** inside Add Clothes so any uploaded photo can be cropped cleanly on a phone screen.
- **AI Full-Outfit Auto-Split** so a user can upload 1 full-outfit photo, let Gemini detect every clothing/accessory item with bounding boxes and metadata, auto-crop each piece, and save all pieces with 1 tap.
- **Zero-friction "lazy-user" flows**: automatic AI tagging on upload, 1-tap Mood launch from Home (auto-generates 3 looks), 1-tap Try-On auto-start from any outfit card, and calmer screens with less text clutter.

### Non-Goals
- **No AI body re-posing of the user's real photo** (changing a sitting/angled selfie into another pose risks distorting face and body likeness).
- **No paid Gemini Nano Banana Try-On** in v1.2 (remains on hold in `IDEAS.md`).
- **No backend server or Firebase Storage** (all image processing runs client-side in Canvas or via free CORS-enabled Hugging Face Spaces + Gemini free tier; all saved images stay compressed `< 320 KB` in Firestore).
- **Minimal `firestore.rules` schema update (via `firestore-rules-author`):** Add optional nullable boolean `hijab` to `users/{uid}.preferences` so female users' Hijab/Hair Studio Model preference persists cleanly across devices. No other rule or collection changes are needed.

### Anti-Goals (What Would Count as Failure)
- Distorting the user's real face or body when cleaning the avatar background.
- Blocking a user from saving an avatar or clothing item if a free Hugging Face Space is slow or busy (always degrade gracefully).
- Making the Add Clothes flow feel complicated or crowded on a `360 x 800` phone screen.
- Breaking Arabic RTL layout, leaving untranslated keys, or leaking API keys / tokens / personal emails into Git.

---

## 3. Constraints

- **Viewport:** Mobile-first `360 x 800`, touch targets `>= 44 x 44px`, zero horizontal overflow, responsive on desktop.
- **Languages:** Full English (LTR) and Arabic (RTL) parity verified by `LanguageContext.test.tsx`.
- **Storage ceiling:** Every saved wardrobe item and avatar must compress under `300 KB` raw (`< 400 KB` base64); Try-On results under `320 KB`.
- **Public GitHub repo safety:** Zero hardcoded secrets, zero personal emails, `.env` and `.firebaserc` gitignored.
- **Free AI tier:**
  - Stylist, Auto-Tagging, and Outfit Auto-Split use Gemini `gemini-3.5-flash-lite` (with existing fallback chain).
  - Virtual Try-On uses `franciszzj/Leffa` (with fallback to `yisol/IDM-VTON` and `Nymbo/Virtual-Try-On`).
  - Studio Background Removal uses `not-lain/background-removal` (`BiRefNet-V2`, Gradio 5 `/png`) with fallback to `briaai/BRIA-RMBG-1.4` (`cpu-basic`, Gradio 5 `/run`).
- **Consumer-ready UI:** No model pickers, custom model IDs, API key inputs, or technical provider names exposed to the user.

---

## 4. Approaches Considered (Try-On Studio Look)

1. **Option 1: Real Photo + Automatic White-Studio Backdrop Only**
   - Strips room background on avatar upload and places the user on a warm-white studio backdrop. Keeps 100% real face and body, but still forces a user to take and upload a full-body selfie before trying Magic Mirror.
2. **Option 2: Proportions-Based Studio Model Only (Skip Avatar Photo)**
   - Replaces personal avatar photos with a standardized studio model matched to gender, height, and weight. Great for zero-effort day-1 use, but users can never see how outfits look with their own face, skin tone, and hair.
3. **Option 3 (Selected by Owner): Both Together (Auto White-Studio Backdrop for Real Photo + Instant Studio Model Default)**
   - Users without a personal photo can run Magic Mirror immediately using a proportion-matched Studio Model on a pure white photoshoot backdrop.
   - When a user uploads their real photo, MAGiCORA automatically removes the background and places them on the exact same clean white-studio backdrop with soft floor shadow and `3:4` framing.
   - Inside Magic Mirror, users can toggle **My Photo** vs. **Studio Model** in 1 tap.

**Studio Model Style & Sourcing (Owner Decision + Builder Calls):**
- `Leffa` and `IDM-VTON` rely on OpenPose + DensePose + Human Parsing (head, neck, shoulders, limbs, torso). Flat white drawings and headless mannequins frequently degrade collar/shoulder alignment or fail human parsing.
- Therefore, the Studio Models will be **clean, photorealistic, full-body neutral lookbook models** standing straight front-facing with arms slightly relaxed, wearing plain fitted light-heather-gray basewear and fitted neutral trousers on a seamless warm-white studio backdrop (`#F8F7F4`) with soft studio shadow. *(Builder call: generated once locally via synthetic editorial image generation so all assets are 100% copyright-free and safe for the public GitHub repo.)*
- **Owner Decision on Female Hijab Toggle:** Show a **Hijab / Hair** toggle (`preferences.hijab?: boolean`) **ONLY when the user selects `gender: 'female'`** (in Profile Setup, Profile Magic DNA, and Magic Mirror's Studio Model switcher). Never display the Hijab toggle for `male` or `unspecified` users.
- We will bundle **9 lightweight static WebP assets** (`public/studio-models/`):
  - Female (Uncovered Hair): `women-slim.webp`, `women-average.webp`, `women-curvy.webp`
  - Female (Modest Hijab + Long-Sleeve Fitted Base): `women-hijab-slim.webp`, `women-hijab-average.webp`, `women-hijab-curvy.webp`
  - Male: `men-slim.webp`, `men-average.webp`, `men-broad.webp`
- Each file targets `<= 70 KB` (`768 x 1024`, `3:4` aspect ratio).
- **Automatic selection logic** (`selectStudioModel(preferences)`):
  - Gender: `'male'` -> `men-*`; `'female'` -> `women-hijab-*` if `preferences.hijab === true` else `women-*`; `'unspecified'` -> `women-*` default (with quick Women/Men selector in Magic Mirror).
  - Build tier from BMI (`weightKg / (heightCm / 100)^2` when both height and weight are provided):
    - `< 20.5` -> `slim`
    - `20.5` to `26.5` -> `average`
    - `> 26.5` -> `curvy` (women) / `broad` (men)
    - Missing height or weight -> `average`.

---

## 5. Detailed Design by Pillar

### Pillar 1: Studio Photoshoot Try-On (Auto White Backdrop + Studio Model)

#### 1A. Automatic Studio Background Cleanup for User Avatar
- **New service:** `src/services/ai/studioBackdropService.ts`
- **Pipeline (`prepareStudioAvatar(sourceDataUrl)`):**
  1. Convert `sourceDataUrl` to Blob.
  2. Call `not-lain/background-removal` (`/png`, `{ f: blob }`) with optional `hfToken`. If it fails or times out (20s timeout), fall back to `briaai/BRIA-RMBG-1.4` (`/run`, `{ image: blob }`).
  3. Receive transparent cutout PNG data URL.
  4. **Canvas Studio Compositor (`composeOnStudioBackdrop(cutoutDataUrl)`):**
     - Render onto a `768 x 1024` (`3:4`) Canvas with a subtle luxury editorial studio gradient (`#FFFFFF` top-center to `#F6F3EE` lower edge).
     - Trim transparent margins of the cutout to find the subject bounding box, scale the person proportionally to fill ~86% of canvas height, centered horizontally with bottom anchored at 94% height (leaving breathing room above the head and below the shoes).
     - Draw a soft elliptical radial floor shadow underneath the subject's feet for natural photoshoot grounding.
     - Draw the cutout crisp on top and compress via `compressDataUrl(..., { maxDimension: 1024, maxBytes: 300_000 })`.
  5. **Graceful fallback:** If both background-removal Spaces fail, return the compressed original photo with `{ studioApplied: false }` so avatar upload never blocks.
- **One-Time Consent & Cutout Safety (Owner Decision Option A + Builder Call):**
  - Show a single 1-time external-AI processing consent checkbox right at Avatar Upload in `ProfileSetupFlow` and `ProfileScreen` (covering both white-studio background removal and Magic Mirror virtual try-on). Once checked, `avatars/primary` is saved with `consentAcceptedAt: Date.now()` so Magic Mirror never stops the user with a second consent box.
  - *(Builder call on cutout safety)*: Auto-apply the white studio backdrop on upload without adding an extra confirmation modal, and keep the compressed original in component state for that session with a 1-tap **"Keep Original"** revert button right below the preview in case a cutout ever clips an edge.
  - Also keep a 1-tap **"Apply White Studio Backdrop"** button on `ProfileScreen` for pre-v1.2 avatars uploaded before studio cleanup existed.
  - Keep a fallback consent checkbox in `TryOnScreen` ONLY if an older pre-v1.2 avatar still has `consentAcceptedAt: null`.
- **No extra wait during Try-On:** Because the clean white studio backdrop is saved once onto `avatars/primary`, every Magic Mirror run automatically produces a white-studio photoshoot result with zero extra latency.

#### 1B. Instant Studio Model & 1-Tap Switcher in Magic Mirror
- **New utility:** `src/services/tryon/studioModels.ts`
  - Exports `STUDIO_MODEL_CATALOG`, `selectStudioModel(preferences)`, and `loadStudioModelAsDataUrl(modelPath)` (fetches `/studio-models/<id>.webp` and converts to data URL for `generateHfVirtualTryOn`).
- **Magic Mirror (`TryOnScreen.tsx`) upgrades:**
  - Add a compact segmented switcher at the top of the avatar preview card:
    - **`Studio Model`** | **`My Photo`**
  - Default mode: `'user'` if the user has uploaded an avatar, otherwise `'studio'` automatically (so a new/lazy user never sees a dead-end "Missing Avatar" blocker!).
  - When `'studio'` is active:
    - Show the proportion-matched Studio Model thumbnail with a small label (e.g. `Studio Model · Women Average` or Arabic equivalent).
    - If the user selected `female` (or switches the quick picker to Female), show the compact **Hijab / Hair** toggle right next to it; hide the Hijab toggle completely for `male` or `unspecified`.
    - **No personal-photo consent checkbox needed** when using Studio Model (since no personal user photo is sent to any external service).
  - When `'user'` is active and no avatar is uploaded yet:
    - Show a clean inline **"Upload My Photo"** prompt (jumping to Profile) while keeping **Studio Model** 1 tap away.
  - Before/After card compares the active base image (either the user's studio-cleaned photo or the Studio Model) against the Try-On output.

---

### Pillar 2: Mobile-First Interactive Manual Image Cropper

- **New component:** `src/components/wardrobe/ImageCropModal.tsx`
- **Pure Canvas + Pointer Events (zero heavy third-party crop dependencies):**
  - Displays the full source image fitted inside a dark studio preview frame (`touch-action: none` so dragging never scrolls the page).
  - Renders a draggable, resizable crop rectangle (`{ x, y, width, height }` in normalized `0..1` image coordinates) with:
    - Semi-transparent dark mask outside the crop box and subtle rule-of-thirds grid lines inside.
    - 4 generous `44 x 44px` hit-area corner handles + whole-box drag to reposition.
    - Quick aspect chips: **Free** (default, best for irregular shapes like shoes/bags/tops), **3:4**, **1:1**.
    - **Reset** button and primary **Apply Crop** button.
- **Canvas Crop Utility (`src/utils/imageCrop.ts`):**
  - `cropImageDataUrl(sourceDataUrl, normalizedRect, options)` clamps coordinates safely (`[0, 1]`, min 5% width/height), crops on an offscreen Canvas, and re-compresses under `300 KB` via `compressDataUrl`.
- **Where it plugs in:**
  - Every pending piece card inside `UploadClothesModal` gets a clean **Crop** button (and keeps a reference to its original uncropped `sourceDataUrl` during that upload session so re-cropping never loses quality).
  - Also accessible on `ItemDetailModal` so users can crop an already-saved wardrobe piece if needed.

---

### Pillar 3: AI Full-Outfit Auto-Split & Zero-Tap Auto-Tagging

#### 3A. AI Full-Outfit Auto-Split
- **New prompt module:** `src/services/ai/prompts/outfitSplit.v1.ts`
  - Uses Gemini Vision (`gemini-3.5-flash-lite` + fallback chain) with strict structured JSON schema `OUTFIT_SPLIT_RESPONSE_SCHEMA_V1`.
  - Instructs Gemini to detect every distinct wearable clothing and accessory piece visible in the photo (up to 6 pieces: tops, jackets, pants, shoes, bags, jewelry; prioritizing main garments like dress/top/jacket/pants/shoes/bag).
  - For each detected item, returns:
    - `suggestedName` (2 to 4 words in active language `en`/`ar`)
    - `category` (strictly one of `CLOTHING_CATEGORIES`)
    - `primaryColor` (in active language)
    - `styleTags` (1 to 3 values from `STYLE_TAGS`)
    - `box_2d`: `[ymin, xmin, ymax, xmax]` integer coordinates in Gemini's native `0..1000` normalized bounding-box space.
- **New Gemini client helper:** `splitOutfitPhoto(imageDataUrl, lang)` in `src/services/ai/geminiClient.ts`
  - Validates and clamps every `box_2d` (rejecting degenerate boxes `< 4%` width or height, adding ~4% visual padding clamped to `[0, 1000]` so garment edges are not clipped).
  - Crops each detected item locally from the source photo via `cropImageDataUrl` and compresses `< 300 KB`.
  - Returns an array of ready-to-save `SplitPieceResult` items, each preserving `sourceDataUrl` so the user can tap **Crop** to fine-tune any AI box if desired.
- **Upload Modal UX (`UploadClothesModal.tsx`):**
  - Clean 2-tab mode toggle at the top of the sheet:
    - **Single Pieces** (default, multi-photo gallery or camera)
    - **Split Full Outfit (AI)** (upload 1 full-outfit photo -> AI automatically splits it into individual tagged piece cards -> user can remove/crop any piece -> 1-tap **Save All (N)**)
  - If AI detects 0 items or errors, show a friendly message and keep the uploaded image available with a 1-tap **Crop Manually** fallback so the user is never stuck.

#### 3B. Automatic AI Auto-Tagging on Upload (Zero Extra Taps)
- When a user adds single piece photos in `UploadClothesModal` and an AI key is available:
  - Immediately kick off `onAutoTagImage` automatically for each newly added piece (with gentle concurrency of 2 at a time and an inline shimmer pill `"Identifying..."`).
  - Only overwrite fields the user has not manually edited yet (track a `touchedFields` set per pending piece so user edits are never clobbered if AI finishes a second later!).
  - Remove the manual "Auto-Fill with AI" button clutter (show only a subtle retry sparkle icon if auto-tagging failed).
  - Result: adding clothes drops from **5+ taps per item** to **Pick photos -> Tap Save**.

---

### Pillar 4: Effortless "Lazy-User" UX Polish

1. **1-Tap Mood Launch from Home (`HomeScreen.tsx` -> `MagicMoodPanel.tsx`):**
   - Pass an `autoRunMoodToken` (timestamp/counter) when the user taps a Mood pill or the **"Style Me"** CTA on Home.
   - `MagicMoodPanel` detects the new token, selects that mood, and **automatically starts generating 3 looks** immediately (if wardrobe has `>= 2` items and AI is ready), cutting out the extra "Generate 3 Looks" tap.
   - Keep an in-flight guard so rapid taps or re-renders never trigger duplicate Gemini calls.
2. **1-Tap Auto-Start Magic Mirror (`TryOnScreen.tsx`):**
   - Pass an `autoStartTryOnToken` when the user taps **Try This Look** from Stylist, Home, or Profile.
   - When Magic Mirror mounts/updates with a new token + valid outfit items:
     - If using **Studio Model** (no personal photo consent needed) OR using **My Photo** with `avatar.consentAcceptedAt` already saved, **automatically start rendering right away**!
     - If using **My Photo** for the very first time (consent not accepted yet), scroll to the consent checkbox cleanly and let the user accept once; every future Try-On auto-starts automatically.
3. **Calmer, Cleaner Screens (`HomeScreen.tsx`, `WardrobeScreen.tsx`, `StylistScreen.tsx`, `TryOnScreen.tsx`, `ProfileSetupFlow.tsx`):**
   - Trim verbose multi-line helper banners into short 1-line hints (or remove redundant instruction boxes once the user already has items).
   - On `HomeScreen`:
     - Update the guided next-step card so once the user has `>= 2` wardrobe items, the next step is **immediately "Style Me Now"** (no longer blocking on Avatar upload because Studio Model is already ready!).
     - Keep a single clear **Add Clothes** shortcut and clean 1-tap Mood chips near the top.
   - On `ProfileSetupFlow`:
     - Update Step 2 copy so uploading a personal photo is clearly optional ("Skip to use instant Studio Model, or upload your photo for a custom white-studio look") with a crisp **Skip for now** link right next to Continue.

---

## 6. Files to Create / Modify (Scope Overview)

- **Static Studio Model Assets:** `public/studio-models/` (`women-slim.webp`, `women-average.webp`, `women-curvy.webp`, `women-hijab-slim.webp`, `women-hijab-average.webp`, `women-hijab-curvy.webp`, `men-slim.webp`, `men-average.webp`, `men-broad.webp`)
- **Security Rules (`firestore-rules-author` subagent):** `firestore.rules` (add optional nullable boolean `hijab` to `isValidUserPreferences`)
- **Utilities & Services:**
  - `src/utils/imageCrop.ts` + `__tests__/imageCrop.test.ts`
  - `src/services/ai/studioBackdropService.ts` + `__tests__/studioBackdropService.test.ts`
  - `src/services/tryon/studioModels.ts` + `__tests__/studioModels.test.ts`
  - `src/services/ai/prompts/outfitSplit.v1.ts`
  - `src/services/ai/geminiClient.ts` + `__tests__/geminiClient.test.ts` (add `splitOutfitPhoto`)
- **UI Components:**
  - `src/components/wardrobe/ImageCropModal.tsx` + `__tests__/ImageCropModal.test.tsx`
  - `src/components/wardrobe/UploadClothesModal.tsx` + `src/components/wardrobe/WardrobeScreen.tsx` + `ItemDetailModal.tsx` + tests
  - `src/components/profile/ProfileScreen.tsx` & `src/components/onboarding/ProfileSetupFlow.tsx` (auto white studio backdrop on upload + optional Studio Model copy)
  - `src/components/tryon/TryOnScreen.tsx` + tests (My Photo / Studio Model switcher + auto-start token)
  - `src/components/home/HomeScreen.tsx`, `src/components/stylist/StylistScreen.tsx`, `src/components/stylist/MagicMoodPanel.tsx`, `src/App.tsx` (1-tap Mood auto-generate + auto-start Try-On + calmer layout)
- **Translations & Docs:**
  - `src/i18n/translations.ts` (full EN + AR parity)
  - `IDEAS.md` & `README.md`

---

## 7. Left to the Builder

- Exact pointer-event math and minimum crop box thresholds inside `ImageCropModal`.
- Exact Canvas radial gradient parameters for the studio floor shadow in `studioBackdropService.ts`.
- Visual prompt wording used to generate the 6 consistent studio lookbook model images in `public/studio-models/`.
- Exact test mocking strategy for Gradio client calls, Canvas 2D context in jsdom, and auto-trigger race guards.
