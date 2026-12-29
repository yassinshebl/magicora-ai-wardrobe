# MAGiCORA Plan 5: Magic Mirror Virtual Try-On, Watermarked Export, n8n Template & 360x800 Verification

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the Magic Mirror Virtual Try-On experience using `@google/genai` (`gemini-nano-banana-2.1` + fallback chain), client-side Canvas MAGiCORA-watermarked download, saved looks gallery with favorites, starter local n8n workflow template, clear README/Firebase deploy guide, and complete live Chrome DevTools mobile emulation (`360 x 800`) verification.

**Architecture:** `src/services/ai/tryOnService.ts` sends the user's base avatar and selected clothing images as inline base64 image blocks to `ai.interactions.create` with `response_format: { type: 'image', aspect_ratio: '3:4' }`, explicit `90_000 ms` timeout, and automatic image model fallback. Generated images are compressed `< 320 KB` before saving to Firestore `looks`, and `src/utils/watermark.ts` composites the refined MAGiCORA editorial watermark on download.

**Tech Stack:** `@google/genai`, HTML5 Canvas API, React 19, TypeScript, Tailwind CSS, Vitest, Chrome DevTools MCP (`360 x 800` mobile emulation).

**Spec:** `docs/superpowers/specs/2026-12-27-magicora-design.md`

## Global Constraints

- Default Try-On image model: `gemini-nano-banana-2.1` with automatic fallback chain `[selectedModel, 'gemini-nano-banana-2.1', 'gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image']` (deduplicated) and explicit `90_000 ms` timeout.
- Explicit first-time AI privacy consent MUST be confirmed before sending the user's avatar photo to Gemini.
- Prevent duplicate Try-On requests while a generation is in flight.
- Every generated Try-On image displays an `AI Preview` badge, offers a **Before / After** toggle, supports **Favorite**, **Save to My Looks** (compressed `< 320 KB` in Firestore), **Delete**, and **Download with MAGiCORA Watermark**.
- Documentation (`README.md`, n8n notes, code comments) uses simple B2-level English, avoids em dashes, and never includes secrets.
- Final verification MUST run locally and inspect the live app via Chrome DevTools in `360 x 800` mobile emulation covering upload flow, responsive layout (zero horizontal overflow in EN LTR and AR RTL), and zero console errors.

## Review Focus

- Attempting Virtual Try-On without an uploaded Avatar or without at least 1 selected garment must show a clear guided action (e.g., "Upload Avatar" or "Pick an Outfit") instead of calling Gemini.
- If the Gemini image API returns a billing/free-tier quota error (`403` / `RESOURCE_EXHAUSTED` / `429`), the UI must show a clear, helpful message explaining that Nano Banana image generation requires a paid-tier Gemini API key in Google AI Studio (not a raw JSON error).
- Clicking "Try This Look" repeatedly while generation is running must never trigger a second concurrent API request.
- Watermark export (`applyMagicoraWatermark`) must preserve the image aspect ratio and draw both the `MAGiCORA` wordmark and `AI PREVIEW` micro-label cleanly without clipping on tall portrait images.
- In Chrome DevTools `360 x 800` mobile emulation, `document.documentElement.scrollWidth <= window.innerWidth` must hold across every tab in both English (LTR) and Arabic (RTL), with zero `console.error` or uncaught page errors.

---

## File Structure

- `src/services/ai/prompts/tryon.v1.ts`
- `src/services/ai/tryOnService.ts`
- `src/utils/watermark.ts`
- `src/components/tryon/TryOnScreen.tsx`
- `src/components/tryon/TryOnResultCard.tsx` (Before/After toggle, AI Preview badge, Favorite, Save, Watermarked Download, Delete)
- `n8n/magicora-style-digest.json` (optional importable local n8n starter workflow)
- `README.md` (clean B2-level English setup, Firebase Spark deploy guide for remote testing, and optional n8n guide)
- Tests: `src/utils/__tests__/watermark.test.ts`, `src/services/ai/__tests__/tryOnService.test.ts`, `src/components/tryon/__tests__/TryOnScreen.test.tsx`

---

### Task 1: Virtual Try-On Service (`gemini-nano-banana-2.1` + Fallback) & Watermark Utility

**Files:**
- Create: `src/services/ai/prompts/tryon.v1.ts`
- Create: `src/services/ai/tryOnService.ts`
- Create: `src/utils/watermark.ts`
- Test: `src/utils/__tests__/watermark.test.ts`, `src/services/ai/__tests__/tryOnService.test.ts`

**Interfaces:**
- Consumes: `settingsStorage`, `buildFallbackChain`, `compressDataUrl`, `WardrobeItem`.
- Produces: `generateVirtualTryOn({ avatarDataUrl, items, lang }): Promise<{ imageDataUrl: string; byteSize: number; modelUsed: string }>`, `applyMagicoraWatermark(imageDataUrl: string): Promise<string>`, `downloadDataUrl(dataUrl: string, filename: string): void`.

- [ ] **Step 1: Write failing tests in `src/utils/__tests__/watermark.test.ts` and `src/services/ai/__tests__/tryOnService.test.ts`**
  - Test 1 (`watermark`): `applyMagicoraWatermark` draws the source image, renders the bottom scrim, draws `MAGiCORA` and `AI PREVIEW` text on Canvas, and returns a valid image data URL.
  - Test 2 (`tryOnService`): Sends avatar + selected garment inline image blocks to `ai.interactions.create` with `response_format: { type: 'image', aspect_ratio: '3:4' }`, compresses `interaction.output_image` under `320 KB`, and returns `{ imageDataUrl, byteSize, modelUsed }`.
  - Test 3 (`tryOnService`): Timeout/503 on `gemini-nano-banana-2.1` falls back automatically to `gemini-3.1-flash-image`; billing `403` surfaces a typed `TryOnError('billing_required')` without retrying.
- [ ] **Step 2: Run tests to verify they fail**
  - Run: `npx vitest run src/utils/__tests__/watermark.test.ts src/services/ai/__tests__/tryOnService.test.ts`
  - Expected: FAIL.
- [ ] **Step 3: Implement `tryon.v1.ts`, `tryOnService.ts`, and `watermark.ts`**
- [ ] **Step 4: Run tests to verify they pass**
  - Run: `npx vitest run src/utils/__tests__/watermark.test.ts src/services/ai/__tests__/tryOnService.test.ts`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add src/services/ai/prompts/tryon.v1.ts src/services/ai/tryOnService.ts src/utils/watermark.ts src/utils/__tests__/watermark.test.ts src/services/ai/__tests__/tryOnService.test.ts`
  - `git commit -m "feat: add Magic Mirror Virtual Try-On service and MAGiCORA watermark export"`

---

### Task 2: `TryOnScreen` (Magic Mirror), Saved Looks & Before/After Preview

**Files:**
- Create: `src/components/tryon/TryOnResultCard.tsx`
- Create: `src/components/tryon/TryOnScreen.tsx`
- Modify: `src/App.tsx`
- Test: `src/components/tryon/__tests__/TryOnScreen.test.tsx`

**Interfaces:**
- Consumes: `useWardrobe`, `useLanguage`, `generateVirtualTryOn`, `applyMagicoraWatermark`, `downloadDataUrl`.
- Produces: `TryOnScreen({ preselectedItemIds?, onNavigateTab, onOpenSettings })`.

- [ ] **Step 1: Write failing tests in `src/components/tryon/__tests__/TryOnScreen.test.tsx`**
  - Test 1: Shows guided prompt when avatar is missing or no items are selected (button disabled).
  - Test 2: Requires privacy consent checkbox before first generation; blocks duplicate clicks while in flight and displays `"A little magic is happening..."`.
  - Test 3: After generation, renders `AI Preview` badge, Before/After toggle switching between avatar and generated render, Favorite + Save to My Looks buttons, and Download (MAGiCORA) button.
- [ ] **Step 2: Run tests to verify they fail**
  - Run: `npx vitest run src/components/tryon/__tests__/TryOnScreen.test.tsx`
  - Expected: FAIL.
- [ ] **Step 3: Implement `TryOnResultCard.tsx` and `TryOnScreen.tsx`, and wire into `src/App.tsx`**
  - Include picker for any saved outfit from `useWardrobe().outfits` plus Saved Looks gallery below with Favorite, Download (watermarked), and Delete controls.
- [ ] **Step 4: Run full Vitest suite**
  - Run: `npx vitest run`
  - Expected: All unit & component tests PASS.
- [ ] **Step 5: Commit**
  - `git add src/components/tryon src/App.tsx`
  - `git commit -m "feat: build Magic Mirror Try-On screen with Before/After and saved looks"`

---

### Task 3: Optional Local n8n Starter Workflow & Clean `README.md` (with Remote Firebase Deploy Steps)

**Files:**
- Create: `n8n/magicora-style-digest.json`
- Create: `README.md`

**Interfaces:**
- Produces: Valid importable n8n workflow JSON matching `N8nEventPayload` from Plan 2; clear B2-level English `README.md` (no em dashes) covering local setup, Firebase Spark provisioning (Google Auth, `allowedUsers/{email}` allowlist, `firebase deploy` for remote mobile testing), Gemini API key setup, and optional n8n webhook usage.

- [ ] **Step 1: Create `n8n/magicora-style-digest.json` and `README.md`**
- [ ] **Step 2: Validate JSON syntax and verify no secrets or em dashes exist**
  - Run: `node -e "JSON.parse(require('fs').readFileSync('n8n/magicora-style-digest.json','utf8')); console.log('valid JSON')"`
  - Expected: `valid JSON`.
- [ ] **Step 3: Commit**
  - `git add n8n README.md`
  - `git commit -m "docs: add README with Firebase Spark deploy guide and optional n8n template"`

---

### Task 4: Full Verification Build & Chrome DevTools Mobile (`360 x 800`) Audit

**Files:**
- Modify: Any layout, accessibility, or console issues uncovered during live mobile verification.

- [ ] **Step 1: Run full TypeScript check, Vitest suite, and production build**
  - Run: `npx tsc --noEmit`, `npx vitest run`, `npm run build`
  - Expected: 0 errors, all tests PASS, clean `dist/` PWA build.
- [ ] **Step 2: Launch locally and verify in Chrome DevTools at `360 x 800` mobile emulation**
  - Start local Vite preview/dev server (`npm run preview` or `npm run dev` on localhost) and delegate browser verification to the `browser` subagent (or Chrome DevTools) at viewport `360 x 800`:
    1. Enter Local Demo mode -> complete quick onboarding -> verify **Home**, **Wardrobe**, **Stylist**, **Try-On**, and **Profile** tabs.
    2. Test the **Upload Flow** end-to-end: upload a sample clothing photo (e.g., from `inspirations/`), verify client-side compression badge `< 300 KB`, save item, confirm it appears in the 2-column Wardrobe grid, and test category filter + favorite toggle.
    3. Test **Manual Outfit Builder** -> send outfit to **Magic Mirror** -> verify Settings modal API key masking & model selector.
    4. Switch language to **Arabic (`AR`)** -> verify `dir="rtl"`, Arabic labels, and `scrollWidth <= innerWidth` (zero horizontal overflow) across all tabs.
    5. Confirm **zero console errors** and **zero uncaught page errors**.
- [ ] **Step 3: Update `IDEAS.md` moving completed Demo v1 features into `Done` and commit any polish fixes**
  - Run final `npx vitest run` and `npm run build` after any edits to verify green state before finishing.
