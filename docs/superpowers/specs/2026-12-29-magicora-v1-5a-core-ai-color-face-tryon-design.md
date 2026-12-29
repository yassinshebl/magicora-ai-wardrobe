# MAGiCORA v1.5A Design Spec: Core AI, Color Palette, Face-Only Try-On & Clean Header

**Date:** 2026-12-29
**Status:** Approved (2026-12-29)
**Scope:** Part A of v1.5 (Core AI accuracy, exact garment color shades, Face-Only Avatar, simple 2-button text-only Try-On, Logo-only Header, Profile Settings consolidation, First/Last Name greeting, and "Style Me" naming). Part B (Weekly Outfit Schedule tab, removing Try-On from bottom nav, and full Home screen declutter) will follow immediately in its own dedicated spec and plan.

---

## 1. Intent & Why

Real usage of MAGiCORA v1.4 on live phones surfaced five specific quality and UX gaps:

1. **Inconsistent Studio Card framing and glasses artifacts:** Some pants generated tilted diagonally instead of upright, and optical glasses got an extra black fabric strap because the shared flat-lay prompt injected `"sharp fabric detail"` even for non-fabric accessories.
2. **Loose color matching on text-added clothes:** Typing a basic color word like `"beige"` or `"pink"` misses the exact shade in the user's closet. Users want a visual color shade palette plus custom color picker.
3. **Weak facial likeness on full-body avatars:** Full-body photos leave too few pixels on the user's face for FLUX.2-klein to preserve likeness, and sending 4 garment card images alongside the avatar makes FLUX.2 split its attention instead of locking onto the face.
4. **Forced avatar default in Try-On:** When a user has a saved avatar and taps "Try This Look", the app auto-starts generating on their avatar without letting them pick the White Boutique Mannequin first.
5. **UI friction and clutter:** The top header repeats Language and Settings on every screen; `"Style Category / Gender (optional)"` blends two different concepts; `"Compressed: X KB"` exposes technical jargon to users; Home greets by full name instead of first name; and `"Stylist"` feels passive compared to `"Style Me"`.

---

## 2. Goals, Non-Goals & Constraints

### Goals
- **Standardized Studio Cards:** Category-specific framing rules so clothing items generate strictly upright (0 degrees, never tilted/diagonal), centered, with uniform white margins, and glasses/hard accessories never receive `"fabric"` wording or extra straps/cords/headbands.
- **Visual Color Shade Palette:** A curated fashion shade palette plus custom color picker in Add Clothes (Checklist & Review) and Wardrobe item editing, saving both the exact shade name (`color`) and optional `colorHex`.
- **Rich Backend `visualDescription`:** Gemini saves a 30 to 50 word English garment description (`<= 400` chars) on every new/edited wardrobe item in Firestore so Studio Cards remain visual-only for the user while Try-On uses accurate structured text.
- **Face-Only Avatar:** Replace full-body avatar upload and slow white-backdrop removal with a simple front-facing head-and-shoulders face portrait guide in Onboarding and Profile.
- **Simple 2-Button Text-Only Try-On:**
  - Both **On Me (My Face)** and **White Mannequin** send ONLY 1 reference image to FLUX.2-klein (either the user's face portrait OR the matte-white mannequin) plus the saved backend `visualDescription` text of every selected item and the user's body measurements/hijab preference.
  - When a user **has** a saved face photo and taps "Try This Look", show a clear 2-button choice explaining **On Me (My Face)** vs. **White Mannequin**, then let them tap **Generate Look** (never auto-start behind their back).
  - When a user **does not** have a saved face photo, default cleanly to **White Mannequin** with a subtle link to add their face photo in Profile.
- **Recreate Look Kept Grounded:** Recreate continues matching similar pieces from the user's own closet and routes "Try This Look" into the new 2-button Try-On chooser.
- **First Name & Last Name:** Separate inputs in Onboarding and Profile; Home greets by **first name only** (`Good day, Yassin`).
- **Logo-Only Top Header & Profile Consolidation:** Top bar shows only the MAGiCORA logo (plus Demo badge in demo mode). Language switcher (`EN / AR`), Account info, Replay Intro Tour, and Sign Out move cleanly into Profile.
- **Copy Polish:** Rename `"Stylist"` to `"Style Me"` (`"نسّق لي"` in Arabic); rename `"Style Category / Gender (optional)"` to `"Gender (optional)"`; clarify **Style Memory** in one plain sentence; remove all `"compressed"` / `"KB"` wording from the UI; show a multi-item comma/"and" example in Add by Text.

### Non-Goals (Deferred to v1.5B)
- Weekly Outfit Schedule (**Week** tab) and replacing the Try-On tab in the bottom navigation bar.
- Full Home screen declutter (Today's Planned Outfit card, removing duplicate Mood banners) and moving Saved Looks into Profile.
- Bulk re-generating existing closet items automatically (users can edit/redraw any existing piece manually if they want a new card).

### Constraints
- Free-tier stack only: Firebase Hosting (Spark), Cloud Firestore (no Storage), Cloudflare Workers AI (`@cf/black-forest-labs/flux-1-schnell`), Hugging Face ZeroGPU (`black-forest-labs/FLUX.2-klein-9B` -> `4B`), Gemini Interactions API.
- Mobile-first (`360 x 800`), bilingual English (LTR) + Arabic (RTL), 44px minimum touch targets.
- Strict backwards compatibility: existing Firestore `users/{uid}` and `users/{uid}/wardrobe/{id}` documents without `firstName`, `lastName`, `visualDescription`, or `colorHex` must continue loading and working with zero errors.
- Any changes to `firestore.rules` MUST be authored by the `firestore-rules-author` specialist subagent.
- Public GitHub repo: never hardcode secrets, tokens, Worker URLs, or personal emails.

---

## 3. Approaches Considered

| Approach | Summary | Tradeoffs | Decision |
|---|---|---|---|
| **Approach A (Selected): 2-Part Rollout (v1.5A then v1.5B)** | Ship Core AI, Color Palette, Face-Only Text Try-On, and Clean Header/Profile in v1.5A; follow with Weekly Planner + Clean Home in v1.5B. | Keeps each plan small, testable, and low-risk; lets both users verify face likeness and Studio Card quality live before adding the Weekly Planner. | **Chosen by Owner** |
| **Approach B: Single Combined v1.5 Release** | Build all Core AI changes plus Weekly Planner, nav changes, and Home redesign in one large plan. | Higher regression risk, harder to review, delays testing face-only Try-On until calendar UI is finished. | Rejected |

---

## 4. Detailed Design

### 4.1 Data Model & Firestore Rules Additions (Backwards-Compatible)

1. **`UserProfile` (`users/{userId}`):**
   - Add optional `firstName?: string` (`<= 60` chars) and `lastName?: string` (`<= 60` chars).
   - Keep `displayName: string` (`<= 100` chars) always populated as `${firstName} ${lastName}`.trim() (or existing displayName fallback) so existing reads/rules stay valid.
   - Helper `getFirstName(profile, user)`: returns `profile?.firstName?.trim()` if set, otherwise first whitespace-separated token of `profile?.displayName ?? user?.displayName ?? 'Guest'`.
2. **`WardrobeItem` (`users/{userId}/wardrobe/{itemId}`):**
   - Add optional `visualDescription?: string` (`<= 400` chars).
   - Add optional `colorHex?: string` (`<= 16` chars, e.g. `#631722`).
   - Legacy items without `visualDescription` gracefully compute a fallback description at runtime: `${item.color ? `${item.color} ` : ''}${item.name} (${item.category})`.
3. **Firestore Security Rules (`firestore.rules`):**
   - Delegated to `firestore-rules-author` subagent:
     - Allow optional `firstName` (`string`, `<= 60`) and `lastName` (`string`, `<= 60`) in `isValidUserProfile`.
     - Allow optional `visualDescription` (`string`, `<= 400`) and `colorHex` (`string`, `<= 16`) in `isValidWardrobeItem`.
   - Deploy rules alongside hosting so writes succeed immediately in production.

### 4.2 Standardized Studio Cards & Exact Color Shade Palette

1. **Category-Aware Prompt Builder (`src/services/ai/studioCatalogService.ts`):**
   - Split prompt framing cleanly by category group (plus eyewear detection on `accessories`):
     - **Garments** (`tops`, `jackets`, `pants`, `skirts`, `dresses`, `abayas`, `sets`, `activewear`):
       - Require: `"strictly upright 0-degree vertical front-facing flat-lay, perfectly straight and symmetrical, centered with even white margin on all four sides, never tilted, never slanted, never rotated diagonally, crisp fabric texture"`.
       - Explicitly forbid: `"no person, no model, no mannequin, no hanger, no text, no watermark"`.
     - **Scarves** (`scarves`):
       - Require: `"neatly folded rectangular or draped centered upright flat-lay on pure white background, even white margin on all four sides, crisp fabric texture, no person, no mannequin, no hanger"`.
     - **Eyewear** (`accessories` when description/name matches `/glass|sunglass|eyewear|spectacle|frame|نظار/i`):
       - Require: `"straight front-facing studio product photograph of standalone eyewear centered horizontally on pure white background, even white margin on all four sides, clean matte or glossy frames and clear/tinted lenses"`.
       - Explicitly forbid: `"no strap, no cord, no headband, no chain, no fabric, no cloth, no case, no face, no person, no mannequin, no text, no watermark"`.
     - **Jewelry & Other Hard Accessories** (`jewelry`, other `accessories`):
       - Require: `"straight centered top-down or front studio product photograph on pure white background, even white margin on all four sides, sharp metallic or material detail, no fabric, no strap unless described, no hands, no person, no mannequin, no text, no watermark"`.
     - **Shoes & Bags** (`shoes`, `bags`):
       - Require: `"clean straight studio product photograph centered with even white margin on all four sides on pure white background, sharp leather and material detail, no feet, no hands, no person, no mannequin, no text, no watermark"`.
   - Include the user's selected `color` shade name clearly at the start of the subject when not already present, so changing a shade in the Color Palette immediately reflects on Redraw.

2. **Rich Backend `visualDescription` (`src/services/ai/prompts/closetScan.v1.ts`):**
   - Increase `visualDescription` target from `15 to 30 words` to **30 to 50 words** in English (clamped to `<= 400` chars in `geminiClient.ts`).
   - Instruct Gemini to specify exact color/shade, silhouette, fit (oversized, tailored, wide-leg, cropped, A-line), neckline/collar, sleeve length, hem length, fabric/material, pattern, and visible hardware (buttons, zippers, pleats, frames) with zero mention of any person, pose, hanger, or background.
   - Update `wardrobe.textEntryPlaceholder` (EN & AR) to clearly show a comma + "and" multi-item example (e.g. `"e.g. white oversized cotton tee, dark wash wide-leg jeans, and black optical glasses"`).

3. **Color Shade Palette (`src/components/wardrobe/ColorShadePicker.tsx` + `src/utils/colorShades.ts`):**
   - Reusable compact component with:
     - 24 curated fashion color swatches (each with an English shade name, Arabic shade name, descriptive English prompt label, and hex value covering neutrals, denim washes, earth tones, pastels, jewel tones, and darks).
     - Native HTML `<input type="color">` custom swatch button so users can pick any exact shade on the spectrum.
     - Deterministic zero-dependency hex-to-shade helper (`describeHexShade(hex)` using RGB/HSL lightness + saturation + hue -> e.g. `"muted dusty rose pink"` or `"deep forest olive green"`) so ANY custom hex pick automatically displays a clean human-readable shade name in the UI (never showing raw `#RRGGBB` hex codes to the user) while keeping the exact `colorHex` + English shade descriptor in the backend AI prompts for Cloudflare Studio Cards and FLUX.2 Try-On (including when the UI is in Arabic!).
   - **Preserving `visualDescription` on edits & Redraw (Builder Call):**
     - When a user edits **only the color/shade** in `UploadClothesModal` or `ItemDetailModal`, preserve Gemini's 30 to 50 word silhouette/fabric `visualDescription` and inject a crisp leading shade override (`"Exact color: <English shade descriptor> (<hex>). ..."`) instead of wiping out the rich description.
     - Only rebuild the base description from `name` + `category` when the user explicitly edits `name` or `category`.
     - In `ItemDetailModal` (editing an existing closet piece), add a **Redraw Studio Card** button: if the item is a legacy v1.4 piece without a stored `visualDescription` and Gemini is configured, expand it via `describeClothingPiecesFromText` first (falling back to `${color} ${name} (${category})` if unavailable), then generate the updated upright Studio Card and save the refreshed `imageDataUrl`, `byteSize`, `visualDescription`, and `colorHex`.

### 4.3 Face-Only Avatar & Removing Technical Jargon

1. **Face Portrait Guide (`src/components/profile/AvatarPoseGuide.tsx` updated or replaced with Face Portrait copy):**
   - Replace full-body standing tips with 3 clear face selfie tips:
     - Clear close-up head-and-shoulders photo facing forward.
     - Even natural daylight with no heavy shadows or sunglasses.
     - Body height, weight, gender, and hijab come from your Magic DNA profile.
2. **Fast Direct Face Upload (`ProfileSetupFlow.tsx` & `ProfileScreen.tsx`):**
   - Remove `prepareStudioAvatar` white-backdrop stripping and remove the `"Apply White Studio Backdrop"` / `"Keep Original"` UI on face uploads (compress cleanly to `maxDimension: 1024`, `maxBytes: 300_000` and save directly so hair, hijab, and skin tones stay sharp and upload is instant).
   - Remove `"Compressed: {kb} KB"` badge from `ProfileScreen.tsx` and remove `"compress"` wording from `gallery.slide1Desc` and `wardrobe.multiHint` in `translations.ts` (EN & AR).
   - Split `"Style Category / Gender (optional)"` -> `"Gender (optional)"` (`"النوع (اختياري)"`).
   - Update `profile.styleMemoryHint` to a clear 1-sentence explanation of how Style Me learns from Love / Dislike / Swap / Save actions.

### 4.4 Simple 2-Button Text-Only Try-On (`TryOnScreen.tsx`, `hfTryOnService.ts`, `fluxTryOn.v1.ts`)

1. **1-Image + Rich-Text FLUX.2 Engine (`hfTryOnService.ts` + `fluxTryOn.v1.ts`):**
   - Both `user` and `studio` modes pass ONLY **1 image** in `input_images`: `[{ image: baseBlob, caption: null }]`.
     - **`user` mode (On Me / My Face):** Image 1 is the user's face portrait. Prompt instructs FLUX.2-klein to generate a full-body luxury studio lookbook photograph of the exact person from Image 1, preserving exact facial identity, eyes, nose, lips, skin tone, hair/hijab, using their saved body measurements (gender, heightCm, weightKg, hijab), standing in a natural relaxed front-facing pose on a seamless warm off-white cyclorama studio backdrop, wearing the complete outfit described by each piece's `visualDescription` (or fallback color + name + category).
     - **`studio` mode (White Mannequin):** Image 1 is the matte-white faceless boutique mannequin. Prompt dresses that exact mannequin on the same clean warm off-white backdrop in the complete outfit described by each piece's `visualDescription`.
   - Model fallback chain: `black-forest-labs/FLUX.2-klein-9B` (`/generate`, when `hfToken` is configured) -> `black-forest-labs/FLUX.2-klein-4B` (`/infer`). Remove the legacy `Leffa` / `OOTDiffusion` / `IDM-VTON` garment-warping fallback since text-only + face-only generation cannot use 2D garment warping models and falling back to them caused misleading multi-step errors.
   - Keep `daily_limit` and `quota_busy` ZeroGPU error handling intact.

2. **Simple 2-Button Try-On UX (`TryOnScreen.tsx`):**
   - **No automatic ZeroGPU trigger on navigation (Builder Call):** Remove `autoStartToken` auto-generation for all users (both with and without a face photo) so tapping `"Try This Look"` never accidentally burns free daily ZeroGPU quota before the user confirms their mode or mannequin settings.
   - **When `avatar` exists:**
     - Display a clean **2-button choice layout** before the Generate button:
       - **Card 1: On Me (My Face):** thumbnail of their face photo + short 1-line explanation ("Uses your face photo and measurements to show you in this outfit.").
       - **Card 2: White Mannequin:** thumbnail of the white mannequin + short 1-line explanation ("Shows the outfit cleanly on a faceless white boutique mannequin.").
     - User taps either card to select it, then taps **Generate Look**.
     - When **White Mannequin** is selected, keep gender/build/hijab auto-matched from Profile with a compact expandable `"Customize mannequin"` toggle so the screen stays uncluttered.
   - **When `avatar` does NOT exist:**
     - Default directly to **White Mannequin** (no extra 2-button choice needed), show the compact outfit strip + **Generate Look** button (still 1 tap to generate, with optional `"Customize mannequin"` before generating), plus a quiet link `"Add your face photo in Profile to try looks on yourself"`.
   - Keep Saved Looks gallery, watermarked download, favorite toggle, and Save Look working identically until v1.5B moves Saved Looks into Profile.

### 4.5 Logo-Only Header, Profile Settings Hub, First/Last Name & "Style Me"

1. **Top Header (`AppShell.tsx`):**
   - Render ONLY `<MagicoraLogo variant="horizontal" />` (and the small Demo badge if `demoMode` is true).
   - Remove the Language toggle button and Settings gear button from the top header.
2. **Profile Settings Section (`ProfileScreen.tsx`):**
   - Add a clean **App Settings & Account** card inside Profile containing:
     - **Name editor** (First Name + Last Name inputs, saved alongside Magic DNA or immediately).
     - **Language switcher** (`English` / `العربية`) with instant LTR/RTL toggle and persistence.
     - **Replay Welcome Tour** button (same callback `App.tsx` passed to `SettingsModal`).
     - **Sign Out** button (showing signed-in email).
   - Remove the floating `SettingsModal` trigger from `App.tsx` (retire `SettingsModal` cleanly or keep it unused without dead UI clutter).
3. **Onboarding Step 1 (`ProfileSetupFlow.tsx`):**
   - Split single `Display Name` input into **First Name** and **Last Name** inputs (pre-filled cleanly by splitting Google's `profile.displayName` on first space).
4. **Home Greeting (`HomeScreen.tsx`):**
   - Greet with first name only (`Good day, Yassin` / `أهلاً بك، ياسين`).
5. **"Style Me" Rename (`translations.ts`):**
   - Update `nav.stylist` and `stylist.title` from `"Stylist"` / `"المنسّق الذكي"` to `"Style Me"` / `"نسّق لي"` (plus any button text referencing Stylist such as `tryon.goToStylist`).

---

## 5. Verification Strategy

- Update and add unit/component tests (Vitest + Testing Library) covering:
  - Category-specific Studio Card prompts (upright clothing, eyewear with zero fabric/strap wording, shade inclusion).
  - `ColorShadePicker` swatch selection + custom hex update.
  - 30-50 word `visualDescription` parsing and persistence through `UploadClothesModal` and `WardrobeScreen` edit/redraw.
  - 1-image + rich-text FLUX.2 try-on payload for both `user` (face portrait) and `studio` (white mannequin), including fallback for legacy items without `visualDescription`.
  - 2-button Try-On chooser behavior (does NOT auto-generate when `avatar` exists; lets user pick On Me vs. White Mannequin then tap Generate).
  - Logo-only `AppShell` header, Profile Language/Sign-Out/Tour/First+Last Name controls, and First-Name-only greeting on `HomeScreen`.
  - `"Style Me"` label across navigation and Stylist screen, and zero `"compressed"` UI strings.
- Audit and deploy updated `firestore.rules` via `firestore-rules-author` + Firebase CLI.
- Run full `npx vitest run` and `npm run build` with zero errors before deploying live.
