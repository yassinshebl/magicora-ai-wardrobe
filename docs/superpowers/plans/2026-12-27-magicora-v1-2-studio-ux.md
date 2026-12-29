# MAGiCORA v1.2 Studio Polish & Effortless UX Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a standardized white-studio photoshoot Try-On experience (auto white backdrop for real photos + 9 proportion-matched Studio Models with a female-only Hijab toggle), a mobile-first manual Crop tool + Gemini AI Full-Outfit Auto-Split, and zero-friction 1-tap UX across MAGiCORA.

**Architecture:** Extend the existing React + TypeScript + Vite PWA client-side architecture without adding a paid backend. Background removal chains free CORS-enabled Hugging Face Spaces (`not-lain/background-removal` -> `briaai/BRIA-RMBG-1.4`) into a Canvas warm-white studio compositor; static WebP Studio Models live under `public/studio-models/`; manual cropping and AI bounding-box outfit splitting run locally via Canvas + Gemini structured JSON (`gemini-3.5-flash-lite`); and a minimal `firestore.rules` update (delegated to `firestore-rules-author`) persists the optional female `hijab` preference.

**Tech Stack:** React 19, TypeScript 5, Tailwind CSS 4, Vite 6 + `vite-plugin-pwa`, `@google/genai`, `@gradio/client`, HTML5 Canvas, Vitest + React Testing Library, Firebase Hosting + Cloud Firestore.

**Spec:** `docs/superpowers/specs/2026-12-27-magicora-v1-2-studio-ux-design.md`

## Global Constraints

- Mobile-first viewport `360 x 800`, touch targets `>= 44 x 44px`, zero horizontal overflow.
- Full bilingual English (LTR) and Arabic (RTL) parity enforced by `src/i18n/__tests__/LanguageContext.test.tsx`.
- Every saved wardrobe item and avatar must compress `< 300 KB` raw (`< 400 KB` base64); Try-On outputs `< 320 KB`.
- Studio Model static assets in `public/studio-models/*.webp` must each be `<= 70 KB` (`768 x 1024`, `3:4`).
- Consumer-ready UI only: never expose model IDs, model pickers, API key inputs, or technical provider names.
- Public GitHub repository safety: zero hardcoded API keys, HF tokens, or personal emails; `.env` and `.firebaserc` remain gitignored.
- Any modification to `firestore.rules` MUST be delegated to the `firestore-rules-author` subagent.
- All documentation, README updates, commit messages, and code comments use simple B2-level English with no em dashes.

## Review Focus

1. **User edits raced by automatic AI auto-tagging:** If a user starts typing a piece's name or changing its category while background auto-tagging is still in flight, AI completion MUST NOT overwrite fields the user already touched (pinned in Task 5).
2. **Degenerate or out-of-bounds Gemini `box_2d` coordinates during Outfit Auto-Split:** If Gemini returns boxes outside `0..1000`, inverted (`ymax <= ymin`), or tiny `< 4%` slivers, the splitter MUST clamp valid boxes and discard degenerate ones cleanly without throwing or creating blank crops (pinned in Task 3 & Task 4).
3. **Background-removal Space failure or timeout during Avatar Upload:** If both `not-lain/background-removal` and `briaai/BRIA-RMBG-1.4` fail or exceed the 20s timeout, `prepareStudioAvatar` MUST gracefully return the compressed original photo (`studioApplied: false`) so avatar upload never blocks (pinned in Task 2).
4. **Hijab toggle visibility & stale state on gender change:** The `Hijab / Hair` toggle MUST render ONLY when `gender === 'female'`, and switching gender to `male` or `unspecified` MUST never select a hijab studio model even if `hijab` was previously `true` (pinned in Task 1 & Task 6).
5. **Duplicate AI calls from auto-run tokens on re-render or StrictMode:** Auto-running Magic Mood from Home (`autoRunMoodToken`) and auto-starting Magic Mirror (`autoStartTryOnToken`) MUST consume each token once with a ref guard so re-renders or React StrictMode never fire duplicate Gemini or Hugging Face calls (pinned in Task 7).

---

### Task 1: Female Hijab Preference, `firestore.rules`, & 9 Static Studio Lookbook Models

**Files:**
- Modify: `src/types/domain.ts:46-55`
- Modify: `firestore.rules` (via `firestore-rules-author` subagent)
- Create: `src/services/tryon/studioModels.ts`
- Create: `public/studio-models/{women-slim,women-average,women-curvy,women-hijab-slim,women-hijab-average,women-hijab-curvy,men-slim,men-average,men-broad}.webp`
- Test: `src/services/tryon/__tests__/studioModels.test.ts`

**Interfaces:**
- Consumes: `UserPreferences`, `GenderOption` from `src/types/domain.ts`
- Produces:
  - `UserPreferences.hijab?: boolean`
  - `StudioModelBuild = 'slim' | 'average' | 'curvy' | 'broad'`
  - `StudioModelGender = 'female' | 'male'`
  - `StudioModelSpec = { id: string; gender: StudioModelGender; hijab: boolean; build: StudioModelBuild; assetPath: string; labelKey: string }`
  - `STUDIO_MODEL_CATALOG: readonly StudioModelSpec[]`
  - `selectStudioModel(prefs?: Partial<UserPreferences>, override?: { gender?: StudioModelGender; hijab?: boolean; build?: StudioModelBuild }): StudioModelSpec`
  - `loadStudioModelAsDataUrl(assetPath: string): Promise<string>`

- [ ] **Step 1: Add `hijab?: boolean` to `UserPreferences` in `src/types/domain.ts` and delegate `firestore.rules` update**
  Add optional `hijab?: boolean` to `UserPreferences`. Invoke `firestore-rules-author` to allow optional nullable boolean `hijab` inside `isValidUserPreferences` in `firestore.rules` (leaving all other rules unchanged).

- [ ] **Step 2: Write the failing unit tests in `src/services/tryon/__tests__/studioModels.test.ts`**
  Cover:
  - `selectStudioModel({ gender: 'female', hijab: true, heightCm: 165, weightKg: 52 })` returns `women-hijab-slim` (`BMI 19.1 < 20.5`).
  - `selectStudioModel({ gender: 'female', hijab: false, heightCm: 165, weightKg: 62 })` returns `women-average`.
  - `selectStudioModel({ gender: 'female', hijab: true, heightCm: 160, weightKg: 74 })` returns `women-hijab-curvy` (`BMI 28.9 > 26.5`).
  - `selectStudioModel({ gender: 'male', hijab: true, heightCm: 180, weightKg: 92 })` returns `men-broad` (ignores stale `hijab: true` for non-female users).
  - `selectStudioModel({ gender: 'unspecified', hijab: true })` returns `women-average` (ignores stale `hijab: true` and defaults missing height/weight to `average`).
  - All 9 entries in `STUDIO_MODEL_CATALOG` have unique `id` and `/studio-models/*.webp` `assetPath`.

- [ ] **Step 3: Run test to verify it fails**
  Run: `npx vitest run src/services/tryon/__tests__/studioModels.test.ts`
  Expected: FAIL (`Cannot find module '../studioModels'`).

- [ ] **Step 4: Implement `src/services/tryon/studioModels.ts`**
  Implement `STUDIO_MODEL_CATALOG` (9 models), `computeBmiBuild(gender, heightCm, weightKg)`, `selectStudioModel`, and `loadStudioModelAsDataUrl` (fetch + `FileReader.readAsDataURL`).

- [ ] **Step 5: Generate and optimize the 9 static WebP Studio Lookbook assets in `public/studio-models/`**
  Use the `image-generator` subagent to generate clean, photorealistic, full-body front-facing neutral lookbook models (3 female uncovered hair, 3 female neutral beige/gray hijab + long-sleeve fitted neutral top, 3 male fitted light-gray crew-neck tee + neutral trousers, all on seamless `#F8F7F4` studio backdrop, arms slightly away from waist, head-to-shoes visible). Convert and resize each to `768 x 1024` WebP (`<= 70 KB` each) into `public/studio-models/` and verify all 9 files exist and are `<= 70 KB`.

- [ ] **Step 6: Run tests and verify pass**
  Run: `npx vitest run src/services/tryon/__tests__/studioModels.test.ts`
  Expected: PASS.

- [ ] **Step 7: Commit**
  Run: `git add src/types/domain.ts firestore.rules src/services/tryon/ public/studio-models/ && git commit -m "feat: add studio lookbook models and female hijab preference"`

---

### Task 2: Studio Photoshoot Background Removal & Canvas Compositor

**Files:**
- Create: `src/services/ai/studioBackdropService.ts`
- Test: `src/services/ai/__tests__/studioBackdropService.test.ts`

**Interfaces:**
- Consumes: `getHfToken` from `src/services/settings/settingsStorage.ts`, `compressDataUrl` from `src/utils/imageCompression.ts`
- Produces:
  - `StudioAvatarResult = { dataUrl: string; byteSize: number; studioApplied: boolean }`
  - `composeOnStudioBackdrop(cutoutDataUrl: string): Promise<{ dataUrl: string; byteSize: number }>`
  - `prepareStudioAvatar(sourceDataUrl: string, options?: { timeoutMs?: number; removeBgFn?: (blob: Blob, hfToken: string | null) => Promise<string>; composeFn?: (cutoutDataUrl: string) => Promise<{ dataUrl: string; byteSize: number }> }): Promise<StudioAvatarResult>`

- [ ] **Step 1: Write the failing unit tests in `src/services/ai/__tests__/studioBackdropService.test.ts`**
  Cover:
  - Primary `not-lain/background-removal` (`/png`, `{ f: blob }`) succeeds -> calls `composeOnStudioBackdrop` -> returns `{ studioApplied: true, byteSize <= 300_000 }`.
  - Primary fails -> falls back to `briaai/BRIA-RMBG-1.4` (`/run`, `{ image: blob }`) -> returns `{ studioApplied: true }`.
  - Both spaces fail or time out -> returns gracefully compressed original photo with `{ studioApplied: false }` (never rejects).

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run src/services/ai/__tests__/studioBackdropService.test.ts`
  Expected: FAIL (`Cannot find module '../studioBackdropService'`).

- [ ] **Step 3: Implement `src/services/ai/studioBackdropService.ts`**
  - Implement `removeBackgroundViaHf(blob, hfToken, timeoutMs)` using `@gradio/client` with `Promise.race` timeout (`20_000ms` default): primary `not-lain/background-removal` `/png` (`{ f: blob }`), fallback `briaai/BRIA-RMBG-1.4` `/run` (`{ image: blob }`).
  - Implement `composeOnStudioBackdrop(cutoutDataUrl)`: draw `768 x 1024` vertical warm-white studio gradient (`#FFFFFF` -> `#F6F3EE`), scan cutout alpha channel to find non-transparent subject bounds, scale proportionally to ~86% canvas height centered horizontally with feet anchored at 94% height, draw soft radial elliptical studio floor shadow under feet, draw cutout crisp on top, compress via `compressDataUrl(..., { maxDimension: 1024, maxBytes: 300_000 })`.
  - Implement `prepareStudioAvatar` with graceful fallback returning `{ dataUrl, byteSize, studioApplied: false }`.

- [ ] **Step 4: Run test to verify it passes**
  Run: `npx vitest run src/services/ai/__tests__/studioBackdropService.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
  Run: `git add src/services/ai/studioBackdropService.ts src/services/ai/__tests__/studioBackdropService.test.ts && git commit -m "feat: add white studio backdrop service with HF background removal"`

---

### Task 3: Client-Side Image Cropper Utility & Mobile Touch Crop Modal

**Files:**
- Create: `src/utils/imageCrop.ts`
- Create: `src/components/wardrobe/ImageCropModal.tsx`
- Modify: `src/i18n/translations.ts` (add EN + AR keys for Crop modal)
- Test: `src/utils/__tests__/imageCrop.test.ts`
- Test: `src/components/wardrobe/__tests__/ImageCropModal.test.tsx`

**Interfaces:**
- Consumes: `compressDataUrl`, `CompressedImageResult` from `src/utils/imageCompression.ts`
- Produces:
  - `NormalizedCropRect = { x: number; y: number; width: number; height: number }` (values in `0..1`)
  - `clampCropRect(rect: NormalizedCropRect): NormalizedCropRect`
  - `box2dToNormalizedRect(box2d: unknown, paddingRatio?: number): NormalizedCropRect | null`
  - `cropImageDataUrl(sourceDataUrl: string, rect: NormalizedCropRect, options?: { maxDimension?: number; maxBytes?: number }): Promise<CompressedImageResult>`
  - `ImageCropModal({ isOpen, imageDataUrl, initialRect, onCancel, onApply })`

- [ ] **Step 1: Write failing unit tests in `src/utils/__tests__/imageCrop.test.ts` and `src/components/wardrobe/__tests__/ImageCropModal.test.tsx`**
  - `imageCrop.test.ts`:
    - `clampCropRect` clamps out-of-range coordinates into `[0, 1]` and enforces `>= 0.05` min width/height.
    - `box2dToNormalizedRect([100, 200, 500, 800], 0.04)` converts Gemini `[ymin, xmin, ymax, xmax]` (0..1000) to `{ x, y, width, height }` with ~4% safe padding clamped to `[0, 1]`.
    - `box2dToNormalizedRect` returns `null` for inverted (`ymax <= ymin`), non-numeric, or degenerate (`< 40` units / `< 4%`) boxes.
    - `cropImageDataUrl` calls Canvas `drawImage` with pixel coordinates matching the normalized rect and compresses `< 300 KB`.
  - `ImageCropModal.test.tsx`:
    - Renders aspect buttons (`Free`, `3:4`, `1:1`), `Reset`, and `Apply Crop`; clicking `Apply Crop` invokes `onApply` with the compressed cropped result.

- [ ] **Step 2: Run tests to verify they fail**
  Run: `npx vitest run src/utils/__tests__/imageCrop.test.ts src/components/wardrobe/__tests__/ImageCropModal.test.tsx`
  Expected: FAIL (modules missing).

- [ ] **Step 3: Implement `src/utils/imageCrop.ts` and `src/components/wardrobe/ImageCropModal.tsx`**
  - Implement `imageCrop.ts` with pure coordinate math and Canvas cropping + `compressDataUrl`.
  - Implement `ImageCropModal.tsx` using Pointer Events (`onPointerDown` / `onPointerMove` / `onPointerUp`, `setPointerCapture`, `touch-action: none`), 4 `44 x 44px` corner drag handles + whole-box drag, rule-of-thirds overlay, `Free / 3:4 / 1:1` aspect presets, `Reset`, and `Apply Crop`.

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run src/utils/__tests__/imageCrop.test.ts src/components/wardrobe/__tests__/ImageCropModal.test.tsx src/i18n/__tests__/LanguageContext.test.tsx`
  Expected: PASS.

- [ ] **Step 5: Commit**
  Run: `git add src/utils/imageCrop.ts src/utils/__tests__/imageCrop.test.ts src/components/wardrobe/ImageCropModal.tsx src/components/wardrobe/__tests__/ImageCropModal.test.tsx src/i18n/translations.ts && git commit -m "feat: add mobile touch image cropper utility and modal"`

---

### Task 4: AI Full-Outfit Auto-Split Service (`outfitSplit.v1.ts` + `geminiClient.ts`)

**Files:**
- Create: `src/services/ai/prompts/outfitSplit.v1.ts`
- Modify: `src/services/ai/geminiClient.ts`
- Test: `src/services/ai/__tests__/geminiClient.test.ts`

**Interfaces:**
- Consumes: `box2dToNormalizedRect`, `cropImageDataUrl` from `src/utils/imageCrop.ts`; `runTextInteractionWithFallback` in `src/services/ai/geminiClient.ts`
- Produces:
  - `SplitOutfitPiece = { suggestedName: string; category: ClothingCategory; primaryColor: string; styleTags: string[]; imageDataUrl: string; byteSize: number; sourceDataUrl: string; cropRect: NormalizedCropRect }`
  - `splitOutfitPhoto(imageDataUrl: string, lang: Language, deps?: { cropFn?: typeof cropImageDataUrl }): Promise<SplitOutfitPiece[]>`

- [ ] **Step 1: Write failing tests in `src/services/ai/__tests__/geminiClient.test.ts`**
  Add tests for `splitOutfitPhoto`:
  - Valid 3-piece Gemini JSON response (`top`, `pants`, `shoes` with valid `box_2d`) returns 3 cropped `SplitOutfitPiece` entries with clamped `cropRect` and preserved `sourceDataUrl`.
  - Filters out invalid/degenerate `box_2d` entries (`[500, 500, 505, 505]` or `[800, 200, 100, 600]`) while keeping valid siblings, caps at 6 pieces, and defaults invalid category/tags safely.
  - Returns empty array `[]` cleanly when Gemini returns `items: []`.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run src/services/ai/__tests__/geminiClient.test.ts`
  Expected: FAIL (`splitOutfitPhoto` not exported).

- [ ] **Step 3: Implement `src/services/ai/prompts/outfitSplit.v1.ts` and `splitOutfitPhoto` in `src/services/ai/geminiClient.ts`**
  - Prompt instructs Gemini Vision to detect up to 6 distinct wearable items (tops, jackets, pants, shoes, bags, jewelry), returning strict JSON `{ items: [{ suggestedName, category, primaryColor, styleTags, box_2d }] }` where `box_2d` is `[ymin, xmin, ymax, xmax]` in `0..1000` normalized coordinates.
  - `splitOutfitPhoto` parses and validates each item, converts `box_2d` via `box2dToNormalizedRect(box, 0.04)`, skips null/degenerate boxes, crops each piece via `cropImageDataUrl`, and returns `SplitOutfitPiece[]`.

- [ ] **Step 4: Run test to verify it passes**
  Run: `npx vitest run src/services/ai/__tests__/geminiClient.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
  Run: `git add src/services/ai/prompts/outfitSplit.v1.ts src/services/ai/geminiClient.ts src/services/ai/__tests__/geminiClient.test.ts && git commit -m "feat: add Gemini full-outfit bounding-box auto-split service"`

---

### Task 5: Effortless Add Clothes (Auto-Tag + Manual Crop + AI Outfit Split) & Item Crop

**Files:**
- Modify: `src/components/wardrobe/UploadClothesModal.tsx`
- Modify: `src/components/wardrobe/ItemDetailModal.tsx`
- Modify: `src/components/wardrobe/WardrobeScreen.tsx`
- Modify: `src/App.tsx` (pass `onSplitOutfitImage`)
- Modify: `src/i18n/translations.ts` (add EN + AR keys for Outfit Auto-Split & auto-tagging)
- Test: `src/components/wardrobe/__tests__/WardrobeScreen.test.tsx`

**Interfaces:**
- Consumes: `ImageCropModal`, `SplitOutfitPiece`, `splitOutfitPhoto`
- Produces:
  - `UploadClothesModal` props extended with optional `onSplitOutfitImage?: (dataUrl: string) => Promise<SplitOutfitPiece[]>`
  - `WardrobeScreen` props extended with optional `onSplitOutfitImage?: (dataUrl: string) => Promise<SplitOutfitPiece[]>`

- [ ] **Step 1: Write failing tests in `src/components/wardrobe/__tests__/WardrobeScreen.test.tsx`**
  Add tests verifying:
  - Single-piece upload automatically invokes `onAutoTagImage` without requiring a manual button click, AND does NOT overwrite `name` or `category` if the user edits those fields before `onAutoTagImage` resolves (`touchedFields` race guard).
  - Clicking **Crop** on a pending upload opens `ImageCropModal` and updates the piece thumbnail/byteSize on Apply.
  - Switching to **Split Full Outfit (AI)** mode and uploading 1 photo calls `onSplitOutfitImage`, populates all detected pieces, and saves them all in 1 tap (`Save to Wardrobe (N)`).
  - If `onSplitOutfitImage` returns `[]` or rejects, displays a friendly fallback error and keeps the photo available with a **Crop Manually** button.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run src/components/wardrobe/__tests__/WardrobeScreen.test.tsx`
  Expected: FAIL.

- [ ] **Step 3: Implement upgrades in `UploadClothesModal.tsx`, `ItemDetailModal.tsx`, `WardrobeScreen.tsx`, and `App.tsx`**
  - Add 2-tab toggle in `UploadClothesModal.tsx`: **Single Pieces** | **Split Full Outfit (AI)**.
  - Track `sourceDataUrl`, `cropRect`, and `touchedFields: Set<'name' | 'category' | 'color' | 'styleTags'>` per pending piece.
  - Auto-run `onAutoTagImage` immediately on new single-piece uploads (max 2 concurrent) without clobbering touched fields; show subtle inline `"Identifying..."` pill and retry sparkle icon only if tagging fails (removing the old manual "Auto-Fill with AI" button).
  - Add **Crop** button to each pending piece card (opening `ImageCropModal` against `sourceDataUrl`) and to `ItemDetailModal.tsx` (allowing users to crop saved wardrobe items and persist updated `imageDataUrl` + `byteSize`).
  - Trim verbose multi-line photo tips into a single clean line.

- [ ] **Step 4: Run test to verify it passes**
  Run: `npx vitest run src/components/wardrobe/__tests__/WardrobeScreen.test.tsx src/i18n/__tests__/LanguageContext.test.tsx`
  Expected: PASS.

- [ ] **Step 5: Commit**
  Run: `git add src/components/wardrobe/ src/App.tsx src/i18n/translations.ts && git commit -m "feat: add manual crop, AI outfit auto-split, and automatic upload tagging"`

---

### Task 6: Profile & Setup Studio Backdrop, Female-Only Hijab Toggle, & One-Time Upload Consent

**Files:**
- Modify: `src/components/onboarding/ProfileSetupFlow.tsx`
- Modify: `src/components/profile/ProfileScreen.tsx`
- Modify: `src/i18n/translations.ts` (add EN + AR keys for studio backdrop upload, consent, Keep Original, and Hijab toggle)
- Test: `src/components/onboarding/__tests__/ProfileSetupFlow.test.tsx`
- Create: `src/components/profile/__tests__/ProfileScreen.test.tsx`

**Interfaces:**
- Consumes: `prepareStudioAvatar` from `src/services/ai/studioBackdropService.ts`, `UserPreferences.hijab`
- Produces:
  - Both `ProfileSetupFlow` and `ProfileScreen` accept optional `prepareStudioAvatarFn?: typeof prepareStudioAvatar` for clean unit testing.
  - Avatar upload sets `consentAcceptedAt: Date.now()` once upload consent is checked, auto-applies white studio backdrop, and exposes a session-scoped 1-tap **Keep Original** revert button.

- [ ] **Step 1: Write failing tests in `ProfileSetupFlow.test.tsx` and `ProfileScreen.test.tsx`**
  Cover:
  - In Step 3 of `ProfileSetupFlow` and in `ProfileScreen`: selecting `male` or `unspecified` hides the Hijab toggle completely; selecting `female` reveals the `Hijab / Hair` toggle and saves `preferences.hijab: true/false` on completion/save.
  - In Step 2 of `ProfileSetupFlow`: shows a clear **Skip for now** option noting Studio Model is ready immediately; uploading a photo requires the 1-time consent checkbox, calls `prepareStudioAvatarFn`, saves `consentAcceptedAt` non-null, and displays **Keep Original** button which reverts to the original compressed photo when tapped.
  - On `ProfileScreen`: existing avatar displays **Apply White Studio Backdrop** button so pre-v1.2 avatars can be upgraded in 1 tap.

- [ ] **Step 2: Run tests to verify they fail**
  Run: `npx vitest run src/components/onboarding/__tests__/ProfileSetupFlow.test.tsx src/components/profile/__tests__/ProfileScreen.test.tsx`
  Expected: FAIL.

- [ ] **Step 3: Implement updates in `ProfileSetupFlow.tsx` and `ProfileScreen.tsx`**
  - Add 1-time AI consent checkbox right above the avatar upload button (defaults to `Boolean(avatar?.consentAcceptedAt)` so returning users never re-check it).
  - Run `prepareStudioAvatar` automatically after client-side compression on upload (showing `"Creating your white studio backdrop..."`), keep original compressed image in component state for a 1-tap **Keep Original** revert button, and save `consentAcceptedAt: Date.now()`.
  - Add conditional **Hijab / Hair** segmented toggle strictly inside `{gender === 'female' && (...)}` and clear `hijab` when switching away from `female`.
  - Add 1-tap **Apply White Studio Backdrop** button on `ProfileScreen` when an avatar is already saved and not freshly studio-cleaned in this session.

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run src/components/onboarding/__tests__/ProfileSetupFlow.test.tsx src/components/profile/__tests__/ProfileScreen.test.tsx src/i18n/__tests__/LanguageContext.test.tsx`
  Expected: PASS.

- [ ] **Step 5: Commit**
  Run: `git add src/components/onboarding/ src/components/profile/ src/i18n/translations.ts && git commit -m "feat: add auto white studio avatar backdrop, upload consent, and female hijab toggle"`

---

### Task 7: Magic Mirror Studio Switcher, 1-Tap Lazy-User Flows, EN/AR Parity, & Live Verification

**Files:**
- Modify: `src/components/tryon/TryOnScreen.tsx`
- Modify: `src/components/stylist/MagicMoodPanel.tsx`
- Modify: `src/components/stylist/StylistScreen.tsx`
- Modify: `src/components/home/HomeScreen.tsx`
- Modify: `src/App.tsx`
- Modify: `src/i18n/translations.ts`
- Modify: `IDEAS.md`, `README.md`
- Test: `src/components/tryon/__tests__/TryOnScreen.test.tsx`, `src/components/stylist/__tests__/StylistScreen.test.tsx`, `src/i18n/__tests__/LanguageContext.test.tsx`

**Interfaces:**
- Consumes: `selectStudioModel`, `loadStudioModelAsDataUrl` from `src/services/tryon/studioModels.ts`
- Produces:
  - `TryOnScreen` props extended with `preferences?: UserPreferences`, `autoStartToken?: number`, `loadStudioModelFn?: typeof loadStudioModelAsDataUrl`
  - `StylistScreen` & `MagicMoodPanel` props extended with `autoRunToken?: number`

- [ ] **Step 1: Add all new EN & AR translation keys to `src/i18n/translations.ts`**
  Add matching EN and AR keys for Studio Model switcher (`Studio Model` / `My Photo`), build/hijab labels (`Hijab` / `Hair`), studio backdrop status (`Creating your white studio backdrop...`, `Keep Original`, `Apply White Studio Backdrop`), cropper labels (`Crop`, `Free`, `Reset`, `Apply Crop`), outfit split (`Single Pieces`, `Split Full Outfit (AI)`, `Splitting outfit...`, `Crop Manually`), auto-tag (`Identifying...`), and updated 1-time upload consent copy. Run `LanguageContext.test.tsx` to verify 100% EN/AR parity.

- [ ] **Step 2: Write failing tests in `TryOnScreen.test.tsx` and `StylistScreen.test.tsx`**
  - `TryOnScreen.test.tsx`:
    - When `avatar` is `null`, Magic Mirror defaults to `Studio Model` and generates immediately WITHOUT any consent checkbox.
    - Displays `Hijab / Hair` toggle in Studio Model panel ONLY when `preferences.gender === 'female'` (hidden for `male` and `unspecified`).
    - When `autoStartToken` increments with valid outfit items (using Studio Model or already-consented My Photo), automatically invokes `generateTryOnFn` exactly ONCE (no duplicate call on re-render).
    - When `avatar` exists with legacy `consentAcceptedAt: null` and mode is `My Photo`, still requires consent before generating.
  - `StylistScreen.test.tsx`:
    - When `autoRunToken` increments in Magic Mood mode with `>= 2` items and AI key ready, automatically invokes `generateMoodFn` exactly ONCE without clicking `Generate 3 Looks`.

- [ ] **Step 3: Run tests to verify they fail**
  Run: `npx vitest run src/components/tryon/__tests__/TryOnScreen.test.tsx src/components/stylist/__tests__/StylistScreen.test.tsx`
  Expected: FAIL.

- [ ] **Step 4: Implement `TryOnScreen.tsx`, `MagicMoodPanel.tsx`, `StylistScreen.tsx`, `HomeScreen.tsx`, and `App.tsx`**
  - `TryOnScreen.tsx`: Add `Studio Model | My Photo` switcher, proportion-matched Studio Model preview + inline quick picker (Women/Men + build; Hijab/Hair strictly when Women), auto-start effect guarded by `lastConsumedTokenRef`, Before/After comparison using active base image (Studio Model or user avatar).
  - `MagicMoodPanel.tsx` & `StylistScreen.tsx`: Consume `autoRunToken` once via `lastConsumedTokenRef` to auto-generate 3 looks when launched from Home; trim noisy helper paragraphs.
  - `HomeScreen.tsx` & `App.tsx`: Wire `autoRunMoodToken` on Mood chip / `Style Me` CTA taps, wire `autoStartTryOnToken` on every `handleSendToTryOn`, update Home guided next-step card so `items.length >= 2` leads straight to `Style Me Now` (no longer blocked on missing avatar), and keep layout calm and uncluttered.

- [ ] **Step 5: Update `IDEAS.md` and `README.md`, then run full verification**
  - Record completed v1.2 features in `IDEAS.md` and update `README.md` (simple B2 English, no em dashes).
  - Run full test suite: `npx vitest run` (all test files must pass).
  - Run production build: `npm run build` (`tsc -b && vite build` must exit 0).
  - Run recursive secret/email scan across `src/`, `public/`, `README.md`, `IDEAS.md`, `firestore.rules`.

- [ ] **Step 6: Commit & Deploy Live (`firestore:rules` + `hosting`) + Mobile `360 x 800` QA**
  - Commit cleanly to `main`.
  - Deploy `npx -y firebase-tools@latest deploy --only firestore:rules,hosting --project magicora-9b6a2 --non-interactive`.
  - Verify live on mobile emulation (`360 x 800`) via Chrome DevTools (check Home 1-tap Mood, Add Clothes Single + Split + Crop modal, Magic Mirror Studio Model + My Photo switcher, Arabic RTL, and zero console errors).
