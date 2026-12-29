# MAGiCORA v1.3 — FLUX.2-klein Full-Outfit Magic Mirror & Cloudflare Studio Catalog Cards

**Date:** 2026-12-28
**Status:** Draft (Pending Owner Approval)
**Scope:** Replace pixel-warping virtual try-on with single-pass `FLUX.2-klein` full-outfit reimagining, and generate clean square studio flat-lay wardrobe cards via Gemini Vision + free Cloudflare Workers AI (`@cf/black-forest-labs/flux-1-schnell`) using zero Hugging Face ZeroGPU credits.

---

## 1. Intent & Why

Real-world testing on the two users' actual wardrobe photos (`test_images/`) exposed three core issues:

1. **Distorted pixel-warped try-ons:** Existing 2D garment-warping Spaces (`franciszzj/Leffa`, `levihsu/OOTDiffusion`, `yisol/IDM-VTON`) paste garment pixels onto rigid mannequin leg masks. Putting a pleated plaid skirt on the pant-shaped matte-white mannequin warped the skirt into distorted plaid trousers, and chaining `lower_body` + `upper_body` created waist collisions.
2. **Fast ZeroGPU quota drain:** Running 2 heavy passes per outfit (`120s` reservation on `Leffa`) exhausted the Free Hugging Face daily ZeroGPU quota after only 3 to 4 outfits.
3. **Messy closet-rack photos breaking "Split Full Outfit":** Users often snap a whole closet rod (`jackets.jpeg`, `jackets 3.jpeg`, `pants.jpeg`) where 10+ garments hang sideways or sit folded in piles. Bounding-box cropping only cuts out unusable 3cm sleeve slivers, which then ruin virtual try-on outputs.

v1.3 fixes all three without requiring a credit card, paid backend, or always-on local GPU server.

---

## 2. Goals, Non-Goals, & Anti-Goals

### Goals
- **Single-Pass Full-Outfit Reimagining (Magic Mirror):** Pass the base image (Studio Mannequin or User Photo) plus all selected outfit pieces (tops, jackets, pants, skirts, dresses, abayas, shoes, bags, scarves/hijab, accessories) in **one single 4-step `FLUX.2-klein` call** (~4s GPU compute).
- **Strict Face Preservation in My Photo Mode:** When the user uses their own avatar photo, the prompt locks onto their exact face, facial features, skin tone, and hair/hijab from Image 1 while reimagining their body naturally wearing the complete outfit in a clean warm-white photoshoot studio.
- **Clean Boutique Mannequin in Studio Model Mode:** Keep the faceless smooth matte-white boutique mannequin with natural flowing skirts, dresses, layered open jackets, and shoes on a clean warm-white background.
- **Clean Square Wardrobe Studio Cards (Zero ZeroGPU Credits):** On both **Single Pieces** and **Split Closet / Full Outfit** uploads, Gemini Vision reads each visible garment (even from a crowded closet rack or folded shelf) and writes a detailed English `visualDescription`. A tiny free Cloudflare Worker (`@cf/black-forest-labs/flux-1-schnell`) renders a clean square 1:1 flat-lay catalog card on a pure white background (~2 to 3s per piece, 10,000 free neurons/day = ~55 cards/day, no credit card, downscaled client-side to 768x768 `< 240KB`).
- **1-Tap Revert to Original:** Users can toggle any pending uploaded piece between `Studio Card` and `Use Original` (and still manually crop their original photo if desired).
- **Backward Compatibility:** Keep all Firestore collections, schemas, and `firestore.rules` unchanged. Existing wardrobe items and avatars continue to work without migration.

### Non-Goals
- No paid APIs, credit card signups, or local GPU deployment.
- No changes to `firestore.rules` or Firestore document schemas.
- No manual AI model pickers exposed to end users.

### Anti-Goals
- **Never spend Hugging Face ZeroGPU quota on wardrobe uploads.** 100% of ZeroGPU quota is reserved strictly for Magic Mirror try-on.
- **Never distort or replace the user's face** in My Photo mode.
- **Never hardcode secrets, tokens, or private Worker URLs** in Git (repository is public).

---

## 3. Approaches Considered

### Part A: Magic Mirror Try-On Engine
| Approach | Result from Live Testing | Decision |
| --- | --- | --- |
| Keep `Leffa` + `OOTDiffusion` + `IDM-VTON` | Rigid 2D mask pasting; warps skirts onto pant legs; ignores shoes/bags/layered jackets; `Leffa` demands 120s reservation per pass. | **Demoted** to last-resort fallback only if FLUX.2 is unavailable. |
| `Qwen-Image-Edit-2511-Fast` / `Qwen-Image-Edit-2511` | `linoyts` Space returned `ZeroGPU worker error`; official Space requested `360s` (`ZeroGPU illegal duration`). | **Rejected.** |
| **`black-forest-labs/FLUX.2-klein-9B` -> `FLUX.2-klein-4B`** | Official Black Forest Labs Spaces (`RUNNING`, CORS `200`). Live spike proved 4-step single-pass full outfit (turtleneck + pleated plaid skirt + real burgundy leather jacket from `jackets 3.jpeg` + ankle boots) rendered cleanly in ~4s GPU compute. | **Picked (Approved by owner after viewing live spike).** |

### Part B: Clean Square Wardrobe Studio Cards (0 ZeroGPU Credits)
| Approach | Tradeoffs | Decision |
| --- | --- | --- |
| Pollinations.ai free endpoint | Live spike returned `HTTP 402` (Payment Required). | **Rejected.** |
| AI Horde (`aihorde.net`) | Free anonymous queue, zero signup, but 15 to 45s wait and weaker SD1.5/SDXL quality. | **Rejected.** |
| CPU Background Removal (`briaai/BRIA-RMBG-1.4`) | Unlimited free CPU (0 ZeroGPU), fast, but cannot fix sideways closet-rack photos (`jackets 3.jpeg`). | **Rejected as primary** (remains available for avatar backdrop). |
| **Cloudflare Workers AI (`@cf/black-forest-labs/flux-1-schnell`)** | 10,000 free neurons/day (~55 clean square 1:1 flat-lays/day at 4 steps, downscaled client-side), no credit card, ~2 to 3s per piece, 0 ZeroGPU credits, fixes sideways closet-rack photos via Gemini description. Requires a one-time ~2-minute free Cloudflare Worker deploy. | **Picked by owner.** |

---

## 4. Technical Design

### 4.1 Shared Runtime Config (`appConfig/ai` in Firestore)
Extend `SharedAiConfig` in `src/services/data/repository.ts`, `firebaseRepository.ts`, `localDemoRepository.ts`, `settingsStorage.ts`, and `AuthContext.tsx` with two optional fields stored in the existing Firestore `appConfig/ai` document (no `firestore.rules` changes required):
- `studioCardWorkerUrl: string | null` (e.g., `https://magicora-studio-cards.<subdomain>.workers.dev`)
- `studioCardWorkerKey: string | null` (optional shared secret sent as `X-Magicora-Key` header so random third parties cannot abuse the free Worker)

When `studioCardWorkerUrl` is `null` or empty (for example in Local Demo Mode or before the Worker is deployed), wardrobe upload gracefully falls back to the original/cropped compressed photo without breaking any flow.

### 4.2 Cloudflare Worker (`cloudflare-worker/`)
Add a clean, public-repo-safe folder `cloudflare-worker/` containing:
- `worker.js`:
  - Allows CORS for `https://magicora-9b6a2.web.app`, `https://magicora-9b6a2.firebaseapp.com`, and `http://localhost:5173`.
  - Handles `OPTIONS` preflight cleanly.
  - On `POST /`, validates optional `env.MAGICORA_WORKER_KEY` against `request.headers.get('X-Magicora-Key')`.
  - Parses JSON `{ prompt: string, seed?: number }` (prompt capped at 600 chars, non-empty).
  - Calls `env.AI.run('@cf/black-forest-labs/flux-1-schnell', { prompt, steps: 4 })` (verified official Cloudflare Workers AI schema: uses `steps` 1..8, fixed 1024x1024 square output; do NOT pass `num_steps`, `width`, or `height`).
  - Returns JSON `{ image: response.image, mimeType: 'image/jpeg' }` (where `response.image` is Cloudflare's base64 JPEG string) with CORS headers; `studioCatalogService` accepts both JSON `{ image, mimeType }` and raw `image/*` binary responses.
- `README.md`: Short, clear step-by-step setup guide for deploying via the Cloudflare Dashboard (zero CLI required, no credit card).

### 4.3 Gemini Vision Description & Closet-Rack Extraction
1. **Single-Piece Auto-Tagging (`src/services/ai/prompts/tagging.v1.ts` & `geminiClient.ts`):**
   - Add required `visualDescription` (English, 15 to 30 words) to `TAGGING_RESPONSE_SCHEMA_V1` and `AutoTagResult`.
   - Prompt asks Gemini to describe exact garment type, color, fabric/texture, cut/silhouette, neckline/sleeves, pattern/print, and visible hardware (zippers, buttons, pleats) while ignoring background, hangers, or person.
2. **Closet / Full-Outfit Multi-Piece Split (`src/services/ai/prompts/outfitSplit.v1.ts` & `geminiClient.ts`):**
   - Update prompt to explicitly handle **both** (a) a person wearing a full outfit / flat-lay pieces **and** (b) a closet rack, hangers, or folded shelf with multiple items visible (up to **8 distinct pieces**).
   - Add required `visualDescription` (English, 15 to 30 words) to every detected item.
   - Make `box_2d` optional/best-effort when Studio Card generation is active:
     - If `studioCardWorkerUrl` is configured, each detected piece generates a clean 512x512 square flat-lay card via `studioCatalogService.generateStudioCatalogCard(visualDescription)` (concurrency 2 so mobile stays responsive).
     - `sourceDataUrl` still stores the best-effort cropped image (if `box_2d` is valid) or the compressed full upload (if `box_2d` is missing/tiny), so the user can always tap `Use Original` or `Crop`.
     - If the Worker call fails for a specific piece, that piece falls back to its `box_2d` crop (or is skipped if no valid crop exists, preserving the existing `Crop Manually` fallback when 0 pieces succeed).

### 4.4 Studio Catalog Card Service (`src/services/ai/studioCatalogService.ts`)
- `buildCatalogFlatLayPrompt(visualDescription: string, category: ClothingCategory): string`:
  - Produces a consistent square catalog prompt:
    `"Clean minimalist flat-lay product photograph of {visualDescription}, laid neatly flat and centered on a pure white studio background, soft even e-commerce lighting, sharp fabric detail, square 1:1 framing, no human, no mannequin, no hanger, no text, no watermark."`
- `generateStudioCatalogCard(params: { visualDescription: string; category: ClothingCategory; timeoutMs?: number })`:
  - Sends `POST` to `studioCardWorkerUrl` with `Content-Type: application/json` and optional `X-Magicora-Key`.
  - Enforces a 25-second per-piece timeout.
  - Converts returned image blob to data URL and compresses with `compressDataUrl(..., { maxDimension: 768, maxBytes: 240_000 })` so Firestore docs remain fast and well under 400KB.
  - Throws typed errors caught cleanly by `UploadClothesModal` so fallback to the original photo is seamless.

### 4.5 Upload Clothes Modal UX (`src/components/wardrobe/UploadClothesModal.tsx`)
- **Single Pieces tab:**
  - When a user picks 1 to 10 photos, background auto-tagging runs (existing race-safe `touchedFields` guard).
  - Once Gemini returns `visualDescription` and if `studioCardWorkerUrl` is configured, automatically generates the clean square Studio Card in the background with a subtle shimmer badge (`Creating studio card...` / `جارٍ تجهيز بطاقة الاستوديو...`).
  - Once ready, swaps the displayed card image to the Studio Card (`usingStudioCard: true`) and provides a compact 1-tap toggle button: **`Original Photo`** <-> **`Studio Card`** (plus `Regenerate Card` icon if they want a fresh render).
  - **Non-blocking Save (builder-check call):** `Save to Wardrobe` stays enabled immediately (matching existing auto-tag behavior so slow/rate-limited Workers never trap the user). If the user taps Save before a piece's Studio Card finishes, that piece saves its currently visible compressed photo and any late Worker response is safely ignored via a mounted/modal-open ref guard.
  - If the user clicks `Crop`, it crops `sourceDataUrl` and switches that piece to `usingStudioCard: false` (so manual crop always wins).
- **Split Closet / Full Outfit tab:**
  - Update tab copy & helper hint (EN + AR) so users know it works on **full-outfit photos, flat-lays, AND closet rack photos**.
  - Shows clear progress (`Finding pieces...` -> `Creating clean studio cards...`) and lets users toggle `Studio Card` / `Original`, edit tags, remove unwanted pieces, or tap `Save All` in 1 tap.

### 4.6 FLUX.2-klein Single-Pass Full-Outfit Magic Mirror (`src/services/ai/hfTryOnService.ts` + `src/services/ai/prompts/fluxTryOn.v1.ts`)
- **Input Image Budget:**
  - Image 1: Base image (Studio Mannequin asset OR User's Avatar photo).
  - Images 2..5 (up to 4 prioritized garment reference images): prioritized in order `dresses/abayas/sets`, `jackets`, `tops/activewear`, `pants/skirts`, `shoes`, `bags`, `scarves`, `jewelry/accessories`.
  - Any additional selected items beyond 4 are still named and described in the prompt so nothing is lost.
- **Prompt Builder (`src/services/ai/prompts/fluxTryOn.v1.ts`):**
  - Accepts `baseMode: 'studio' | 'user'`, `items: WardrobeItem[]`, `referencedItemIds: string[]`, and optional `preferences?: UserPreferences`.
  - Maps each referenced image explicitly (`"the deep burgundy leather jacket from image 2"`, `"the plaid pleated skirt from image 3"`).
  - **Studio Model (`baseMode === 'studio'`):**
    - Instructs FLUX.2 to keep the exact faceless smooth matte-white boutique mannequin from Image 1, warm off-white seamless cyclorama studio background, realistic drape (skirts flow freely, jackets layer naturally over tops, shoes/bags styled coherently), and soft editorial studio lighting.
    - If `preferences?.hijab` is true on a female mannequin, keeps modest full coverage and matching white/neutral drape.
  - **My Photo (`baseMode === 'user'`):**
    - Instructs FLUX.2: **"Preserve the exact face, facial features, eyes, nose, lips, skin tone, and hair (or hijab) of the person in image 1 with strict facial likeness."**
    - Places them in a natural, relaxed standing full-body fashion lookbook pose on a clean warm off-white seamless studio background, wearing every selected piece naturally (removing their old clothes, old belt, and original room background).
    - Incorporates `gender`, `heightCm`, `weightKg`, and `hijab` naturally for realistic proportions and modest styling when enabled.
- **Verified Gradio API Contract & Model Execution Chain (`hfTryOnService.ts`):**
  - Both `black-forest-labs/FLUX.2-klein-9B` (`/generate`) and `black-forest-labs/FLUX.2-klein-4B` (`/infer`) were verified live against `/gradio_api/info` and share the exact same named parameter keys:
    ```ts
    {
      prompt: string,
      input_images: Array<{ image: Blob; caption: null }>, // Image 1 = base avatar/mannequin, Images 2..5 = up to 4 selected items
      mode_choice: 'Distilled (4 steps)',
      seed: 42,
      randomize_seed: false,
      width: 768,
      height: 1024,
      num_inference_steps: 4,
      guidance_scale: 1,
      prompt_upsampling: false,
    }
    ```
  - Verified response format for both Spaces: `res.data = [ { url: 'https://.../image.webp', path: '...' }, seed ]`, parsed cleanly by `extractOutputImageUrl(res.data)`.
  1. **Primary (when `hfToken` is present):** `black-forest-labs/FLUX.2-klein-9B` (`/generate`, 190s reservation <= 300s Free quota).
  2. **Fallback 1 (and primary when anonymous or when 9B hits 190s reservation limit):** `black-forest-labs/FLUX.2-klein-4B` (`/infer`, 95s reservation).
  3. **Smart Quota Short-Circuit:** If `FLUX.2-klein-4B` fails with a verified `0s left` / `daily_limit` error, stop immediately and throw `HfTryOnError('daily_limit', ...)` without wasting extra calls.
  4. **Fallback 2 (only if both FLUX.2 Spaces have non-quota outages/errors):** Existing `Leffa` / `OOTDiffusion` / `IDM-VTON` fallback chain for clothing garments.
- **TryOnScreen Wiring (`src/components/tryon/TryOnScreen.tsx`):**
  - Passes `baseMode` (`'studio' | 'user'`) and `preferences` into `generateHfVirtualTryOn` so the FLUX.2 prompt adapts automatically.
  - Allows trying on **any** outfit combination (including shoes, bags, scarves, jewelry alongside clothing; still requires at least 1 selected item).
  - Updates progress text to reflect single-pass generation (`Styling your full look...` / `جارٍ تنسيق الإطلالة الكاملة...`).

---

## 5. What Is Left to the Builder

- Exact Vitest unit test structure and mocks for `studioCatalogService`, updated `hfTryOnService`, `fluxTryOn.v1`, `geminiClient`, and `UploadClothesModal`.
- Exact Tailwind styling for the `Studio Card` / `Original Photo` chip and shimmer loading state, following MAGiCORA's existing burgundy/ivory/champagne token system (`src/styles/tokens.css`).
- Exact Arabic + English translation keys in `src/i18n/translations.ts`.
