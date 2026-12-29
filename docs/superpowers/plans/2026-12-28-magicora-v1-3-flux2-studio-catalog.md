# MAGiCORA v1.3 — FLUX.2-klein Magic Mirror & Cloudflare Studio Catalog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (Native) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade Magic Mirror to single-pass `FLUX.2-klein` full-outfit reimagining (strict face preservation in My Photo mode, clean white boutique mannequin in Studio Model mode) and generate clean square flat-lay wardrobe cards via Gemini Vision + free Cloudflare Workers AI (`@cf/black-forest-labs/flux-1-schnell`) without spending ZeroGPU credits.

**Architecture:** `appConfig/ai` in Firestore supplies the optional `studioCardWorkerUrl` and `studioCardWorkerKey` at runtime. Wardrobe uploads use Gemini Vision to produce an English `visualDescription` for single pieces or crowded closet-rack photos, then call the Cloudflare Worker to render 1024x1024 flat-lay cards (downscaled client-side `< 240KB`) with a 1-tap `Studio Card` / `Original Photo` toggle. Magic Mirror calls `black-forest-labs/FLUX.2-klein-9B` (`/generate`) -> `black-forest-labs/FLUX.2-klein-4B` (`/infer`) in one 4-step pass with up to 5 reference images (base + 4 prioritized items), short-circuiting on verified daily ZeroGPU limits and falling back to legacy VTON only on non-quota outages.

**Tech Stack:** React 19, TypeScript, Vite PWA, Tailwind CSS v4, `@google/genai`, `@gradio/client`, Cloudflare Workers AI (`@cf/black-forest-labs/flux-1-schnell`), Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-28-magicora-v1-3-flux2-studio-catalog-design.md`

## Global Constraints

- Zero paid APIs, zero credit cards, zero hardcoded secrets/tokens/Worker URLs in Git (public repo).
- Never spend Hugging Face ZeroGPU credits on wardrobe uploads (100% of ZeroGPU quota reserved for Magic Mirror).
- No changes to `firestore.rules` or Firestore document schemas.
- Bilingual English (LTR) + Arabic (RTL) copy for all new UI labels/hints.
- `Save to Wardrobe` stays non-blocking while background Studio Cards generate; late Worker responses after modal close/save are ignored safely.

## Review Focus

- Worker URL missing or blank in `appConfig/ai` (or Local Demo Mode) must never throw or break single/split uploads; must cleanly fall back to compressed original/cropped photo.
- Cloudflare Worker returning HTTP 401/429/500, malformed JSON, or timing out (>25s) must gracefully keep the original/cropped photo for that piece without blocking other pieces or saving.
- User tapping `Save to Wardrobe` or closing `UploadClothesModal` while background Studio Cards are still in-flight must not trigger state updates on an unmounted modal or overwrite saved items.
- Selecting >4 outfit items (e.g., top + jacket + skirt + shoes + bag + scarf) in Magic Mirror must cap `input_images` at 5 (base + 4 prioritized garments) while still describing every selected item in the FLUX.2 prompt.
- Verified `daily_limit` (`0s left` / `runs limit`) on `FLUX.2-klein-4B` must short-circuit immediately and throw `HfTryOnError('daily_limit')` without wasting fallback calls to `Leffa`/`OOTDiffusion`/`IDM-VTON`.

---

### Task 1: Shared Runtime Config & Cloudflare Worker Bundle

**Files:**
- Modify: `src/services/data/repository.ts`
- Modify: `src/services/data/firebaseRepository.ts`
- Modify: `src/services/data/localDemoRepository.ts`
- Modify: `src/services/settings/settingsStorage.ts`
- Modify: `src/context/AuthContext.tsx`
- Create: `cloudflare-worker/worker.js`
- Create: `cloudflare-worker/README.md`
- Test: `src/services/settings/__tests__/settingsStorage.test.ts`

**Interfaces:**
- Produces:
  - `SharedAiConfig`: `{ geminiApiKey: string | null; hfToken: string | null; studioCardWorkerUrl: string | null; studioCardWorkerKey: string | null }`
  - `setRuntimeStudioCardWorker(config: { url: string | null; key: string | null }): void`
  - `getStudioCardWorkerConfig(): { url: string | null; key: string | null }`

- [ ] **Step 1: Write failing test in `src/services/settings/__tests__/settingsStorage.test.ts`**
  Assert `setRuntimeStudioCardWorker` trims whitespace, stores `{ url, key }`, and normalizes empty strings to `null` via `getStudioCardWorkerConfig()`.
- [ ] **Step 2: Run targeted test to verify RED**
  Run: `npx vitest run src/services/settings/__tests__/settingsStorage.test.ts`
- [ ] **Step 3: Implement config fields + `cloudflare-worker/worker.js` & `README.md`**
  - Update `SharedAiConfig`, `firebaseRepository.getSharedAiConfig()`, `localDemoRepository.getSharedAiConfig()`, `settingsStorage.ts`, and `AuthContext.tsx` (`hydrateUserProfile` calls `setRuntimeStudioCardWorker`).
  - Write `cloudflare-worker/worker.js` using verified `{ prompt, steps: 4 }` -> `{ image, mimeType: 'image/jpeg' }` with CORS for `magicora-9b6a2.web.app`, `magicora-9b6a2.firebaseapp.com`, and `localhost:5173`.
- [ ] **Step 4: Run targeted test to verify GREEN**
  Run: `npx vitest run src/services/settings/__tests__/settingsStorage.test.ts`
- [ ] **Step 5: Commit**
  `git commit -m "feat: add runtime Cloudflare Studio Card Worker config and reference worker"`

---

### Task 2: Studio Catalog Card Service (`studioCatalogService.ts`)

**Files:**
- Create: `src/services/ai/studioCatalogService.ts`
- Test: `src/services/ai/__tests__/studioCatalogService.test.ts`

**Interfaces:**
- Consumes: `getStudioCardWorkerConfig()` from `settingsStorage.ts`, `compressDataUrl()` from `imageCompression.ts`
- Produces:
  - `buildCatalogFlatLayPrompt(visualDescription: string, category: ClothingCategory): string`
  - `generateStudioCatalogCard(params: { visualDescription: string; category: ClothingCategory; timeoutMs?: number }): Promise<{ dataUrl: string; byteSize: number } | null>`

- [ ] **Step 1: Write failing tests in `src/services/ai/__tests__/studioCatalogService.test.ts`**
  Cover: (a) returns `null` immediately when `studioCardWorkerUrl` is not configured, (b) sends `POST` with `{ prompt }` and `X-Magicora-Key` when configured, parses `{ image, mimeType }` JSON response, and compresses `< 240KB`, (c) also parses raw `image/jpeg` binary response, (d) returns `null` cleanly on HTTP 401/500 or timeout without throwing unhandled rejections.
- [ ] **Step 2: Run targeted test to verify RED**
  Run: `npx vitest run src/services/ai/__tests__/studioCatalogService.test.ts`
- [ ] **Step 3: Implement `src/services/ai/studioCatalogService.ts`**
  Enforce 25s default timeout via `AbortController`, compress via `compressDataUrl(..., { maxDimension: 768, maxBytes: 240_000 })`.
- [ ] **Step 4: Run targeted test to verify GREEN**
  Run: `npx vitest run src/services/ai/__tests__/studioCatalogService.test.ts`
- [ ] **Step 5: Commit**
  `git commit -m "feat: add Cloudflare Workers AI Studio Catalog Card service"`

---

### Task 3: Gemini Vision `visualDescription` & Closet-Rack Multi-Piece Extraction

**Files:**
- Modify: `src/services/ai/prompts/tagging.v1.ts`
- Modify: `src/services/ai/prompts/outfitSplit.v1.ts`
- Modify: `src/services/ai/geminiClient.ts`
- Test: `src/services/ai/__tests__/geminiClient.test.ts`

**Interfaces:**
- Consumes: `generateStudioCatalogCard()` from `studioCatalogService.ts`
- Produces:
  - `AutoTagResult`: adds `visualDescription: string`
  - `SplitOutfitPiece`: adds `visualDescription: string`, `studioCardDataUrl?: string`, `studioCardByteSize?: number`, `usingStudioCard?: boolean`

- [ ] **Step 1: Write failing tests in `src/services/ai/__tests__/geminiClient.test.ts`**
  Cover: (a) `autoTagClothingItem` returns `visualDescription` (with clean fallback from color + suggestedName if omitted), (b) `splitOutfitPhoto` detects up to 8 items including closet-rack items without valid `box_2d` when `studioCardFn` succeeds, (c) falls back cleanly to `box_2d` crop when `studioCardFn` returns `null`.
- [ ] **Step 2: Run targeted test to verify RED**
  Run: `npx vitest run src/services/ai/__tests__/geminiClient.test.ts`
- [ ] **Step 3: Update `tagging.v1.ts`, `outfitSplit.v1.ts`, and `geminiClient.ts`**
  Add `visualDescription` to both schemas/prompts, allow closet-rack/shelf extraction (up to 8 pieces), and wire optional `studioCardFn` (defaulting to `generateStudioCatalogCard`) with concurrency 2 in `splitOutfitPhoto`.
- [ ] **Step 4: Run targeted test to verify GREEN**
  Run: `npx vitest run src/services/ai/__tests__/geminiClient.test.ts`
- [ ] **Step 5: Commit**
  `git commit -m "feat: add Gemini visualDescription and closet-rack studio card extraction"`

---

### Task 4: Upload Clothes Modal — Studio Card Preview, 1-Tap Original Toggle, & Closet-Rack Copy

**Files:**
- Modify: `src/components/wardrobe/UploadClothesModal.tsx`
- Modify: `src/i18n/translations.ts`
- Test: `src/components/wardrobe/__tests__/WardrobeScreen.test.tsx`

**Interfaces:**
- Consumes: `AutoTagResult` (with `visualDescription`), `SplitOutfitPiece` (with `studioCardDataUrl`), `generateStudioCatalogCard()`
- Produces: Non-blocking background Studio Card generation in Single Pieces mode + 1-tap `Studio Card` / `Original Photo` toggle in both Single and Split modes + updated EN/AR closet-rack copy.

- [ ] **Step 1: Write failing test in `src/components/wardrobe/__tests__/WardrobeScreen.test.tsx`**
  Cover: (a) Single upload auto-generates a Studio Card when available and lets user toggle back to `Original Photo` in 1 tap, (b) `Save to Wardrobe` remains enabled immediately while a Studio Card is still generating, and unmounting/closing cancels late state updates cleanly.
- [ ] **Step 2: Run targeted test to verify RED**
  Run: `npx vitest run src/components/wardrobe/__tests__/WardrobeScreen.test.tsx`
- [ ] **Step 3: Update `UploadClothesModal.tsx` and `translations.ts`**
  Add `studioCardDataUrl`, `studioCardByteSize`, `usingStudioCard`, `generatingCard` fields to `PendingPiece`, add `mountedRef` guard, wire `Studio Card` / `Original Photo` toggle chip, and update EN/AR copy for closet racks.
- [ ] **Step 4: Run targeted test to verify GREEN**
  Run: `npx vitest run src/components/wardrobe/__tests__/WardrobeScreen.test.tsx`
- [ ] **Step 5: Commit**
  `git commit -m "feat: add Studio Card preview and 1-tap Original toggle to UploadClothesModal"`

---

### Task 5: FLUX.2-klein Single-Pass Full-Outfit Magic Mirror

**Files:**
- Create: `src/services/ai/prompts/fluxTryOn.v1.ts`
- Modify: `src/services/ai/hfTryOnService.ts`
- Modify: `src/components/tryon/TryOnScreen.tsx`
- Modify: `src/i18n/translations.ts`
- Test: `src/services/ai/__tests__/hfTryOnService.test.ts`
- Test: `src/components/tryon/__tests__/TryOnScreen.test.tsx`

**Interfaces:**
- Produces:
  - `selectPriorityTryOnItems(items: WardrobeItem[], maxRefs?: number): WardrobeItem[]`
  - `buildFluxTryOnPromptV1(params: { baseMode: 'studio' | 'user'; items: WardrobeItem[]; referencedItems: WardrobeItem[]; preferences?: UserPreferences }): string`
  - `generateHfVirtualTryOn(params: { avatarDataUrl: string; items: WardrobeItem[]; baseMode?: 'studio' | 'user'; preferences?: UserPreferences; onProgress?: ... }): Promise<HfTryOnResult>`

- [ ] **Step 1: Write failing tests in `src/services/ai/__tests__/hfTryOnService.test.ts` and `TryOnScreen.test.tsx`**
  Cover: (a) `FLUX.2-klein-9B` (`/generate`) runs first when `hfToken` is set and falls back to `FLUX.2-klein-4B` (`/infer`) on 190s reservation error, (b) `input_images` is capped at 5 (base + 4 prioritized garments) while all 6 selected items appear in the prompt, (c) `baseMode: 'user'` prompt explicitly locks strict facial likeness from Image 1 while `baseMode: 'studio'` preserves the faceless matte-white boutique mannequin, (d) verified `daily_limit` (`0s left`) on `FLUX.2-klein-4B` short-circuits immediately without calling `Leffa`/`OOTDiffusion`/`IDM-VTON`, (e) `TryOnScreen` passes `baseMode` and `preferences` to `generateTryOnFn`.
- [ ] **Step 2: Run targeted tests to verify RED**
  Run: `npx vitest run src/services/ai/__tests__/hfTryOnService.test.ts src/components/tryon/__tests__/TryOnScreen.test.tsx`
- [ ] **Step 3: Implement `fluxTryOn.v1.ts`, update `hfTryOnService.ts`, `TryOnScreen.tsx`, and `translations.ts`**
  Use verified Gradio contract (`input_images: Array<{ image: Blob; caption: null }>`, `mode_choice: 'Distilled (4 steps)'`, `num_inference_steps: 4`, `guidance_scale: 1`, `width: 768`, `height: 1024`, `prompt_upsampling: false`, `randomize_seed: false`, `seed: 42`).
- [ ] **Step 4: Run full test suite & production build**
  Run: `npx vitest run` and `npm run build` -> all tests pass, build exits 0.
- [ ] **Step 5: Commit & Deploy to Firebase Hosting**
  Commit cleanly on `main` and deploy live to `https://magicora-9b6a2.web.app`.
