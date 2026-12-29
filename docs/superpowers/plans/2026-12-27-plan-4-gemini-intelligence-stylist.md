# MAGiCORA Plan 4: Shared Gemini Intelligence Layer, Unified Stylist & Home Dashboard

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the resilient `@google/genai` client (with explicit timeouts, exponential backoff, automatic model fallback chain, versioned prompts, and strict wardrobe-ID grounding), wire AI clothing auto-tagging into Wardrobe, build the unified Stylist screen (Manual Mode, Magic Mood 3-look generator, Recreate This Look screenshot matcher, shared Swap/Remove/Love/Dislike/Save actions), and complete the Home Dashboard.

**Architecture:** All Gemini calls go through `src/services/ai/geminiClient.ts` using `@google/genai` (`ai.interactions.create` with `response_format` JSON Schema). Prompts are isolated and versioned in `src/services/ai/prompts/`. Stylist sub-modes (`manual`, `mood`, `recreate`) share one reusable `OutfitCompositionCard` and `ItemSwapSheet`, feeding feedback directly into Firestore `styleMemory`.

**Tech Stack:** `@google/genai` (>= 3.8.0), React 19, TypeScript, Tailwind CSS, `lucide-react`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-27-magicora-design.md`

## Global Constraints

- Always use `@google/genai` `ai.interactions.create(...)` (NEVER legacy `@google/generative-ai` or deprecated `gemini-2.0`/`2.5` models).
- Default text/vision model: `gemini-3.5-flash-lite` with automatic fallback chain `[selectedModel, 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-4-hydrogen']` (deduplicated) and explicit `35_000 ms` timeout per attempt.
- Exponential backoff retries transient `429` / `503` / timeout errors (up to 2 attempts per model) and NEVER retries `400` / `401` / `403`.
- Wardrobe Grounding Guard MUST strip any AI-returned `itemId` not present in the user's real saved wardrobe so MAGiCORA never recommends clothes the user does not own.
- Magic Mood returns **exactly 3 distinct outfits** (or as many distinct valid combinations as the closet can form if the closet has fewer than 3 pieces), each with a warm explanation in the active language (`en` or `ar`).
- Recreate This Look takes an uploaded inspiration screenshot/photo (compressed in memory, never saved to Firestore) and outputs matched owned items, close alternatives, and missing pieces.

## Review Focus

- If the primary Gemini model times out or returns HTTP `503`, `geminiClient` must automatically fall back to the next model in the chain and succeed transparently while reporting which model answered.
- If the Gemini API returns `401` / `403` (invalid key), `geminiClient` must fail immediately with zero retries and a clear localized message prompting the user to check Settings.
- If Gemini hallucinates a non-existent `itemId` in Magic Mood or Recreate This Look, the grounding validator must remove that ID and drop any resulting empty outfit cleanly.
- Pressing "Generate 3 Looks" or "Match My Wardrobe" twice rapidly must be blocked by an in-flight lock so duplicate API calls never fire.
- When a user clicks "Not my style" or "Love it" on a Magic Mood outfit, a `StyleMemoryEvent` must be saved and included in subsequent Stylist prompt context so disliked combos are avoided.

---

## File Structure

- `src/services/ai/prompts/tagging.v1.ts`
- `src/services/ai/prompts/stylist.v1.ts`
- `src/services/ai/prompts/recreate.v1.ts`
- `src/services/ai/grounding.ts` (strict wardrobe ID validation, JSON sanitization, fallback chain deduplication)
- `src/services/ai/geminiClient.ts` (`testGeminiConnection`, `autoTagClothingItem`, `generateMagicMoodOutfits`, `recreateLookFromImage`)
- `src/components/stylist/OutfitCompositionCard.tsx` (shared visual outfit collage + Love/Dislike/Swap/Remove/Save/Try On bar)
- `src/components/stylist/ItemSwapSheet.tsx` (bottom sheet to replace a slot with another owned item in that category)
- `src/components/stylist/ManualOutfitBuilder.tsx`
- `src/components/stylist/MagicMoodPanel.tsx`
- `src/components/stylist/RecreateLookPanel.tsx`
- `src/components/stylist/StylistScreen.tsx`
- `src/components/home/HomeScreen.tsx`
- Tests: `src/services/ai/__tests__/grounding.test.ts`, `src/services/ai/__tests__/geminiClient.test.ts`, `src/components/stylist/__tests__/StylistScreen.test.tsx`

---

### Task 1: Grounding Guard, Versioned Prompts & Resilient `geminiClient`

**Files:**
- Create: `src/services/ai/prompts/tagging.v1.ts`, `src/services/ai/prompts/stylist.v1.ts`, `src/services/ai/prompts/recreate.v1.ts`
- Create: `src/services/ai/grounding.ts`
- Create: `src/services/ai/geminiClient.ts`
- Test: `src/services/ai/__tests__/grounding.test.ts`, `src/services/ai/__tests__/geminiClient.test.ts`

**Interfaces:**
- Consumes: `settingsStorage` (`getApiKey`, `getModelPrefs`, `incrementSessionUsage`), `WardrobeItem`, `UserPreferences`, `StyleMemoryEvent`, `Language`.
- Produces: `AutoTagResult`, `GeneratedOutfitSuggestion`, `RecreateLookResult`, `buildFallbackChain(primary, defaults)`, `validateGroundedItemIds(ids, wardrobe)`, `testGeminiConnection(apiKeyOverride?)`, `autoTagClothingItem(imageDataUrl, lang)`, `generateMagicMoodOutfits({ wardrobe, mood, style?, occasion?, preferences, memory, lang })`, `recreateLookFromImage({ inspirationDataUrl, wardrobe, lang })`.

- [ ] **Step 1: Write failing tests in `src/services/ai/__tests__/grounding.test.ts` and `geminiClient.test.ts`**
  - Test 1 (`grounding`): `validateGroundedItemIds(['id1', 'fake-id', 'id2', 'id1'], wardrobe)` returns deduplicated `['id1', 'id2']`.
  - Test 2 (`grounding`): `buildFallbackChain('gemini-4-hydrogen', TEXT_MODEL_FALLBACKS)` returns deduplicated ordered array starting with `'gemini-4-hydrogen'`.
  - Test 3 (`geminiClient`): Mocked `@google/genai` failing with HTTP `503` on first model automatically falls back to `'gemini-3.1-flash-lite'` and returns parsed structured outfits.
  - Test 4 (`geminiClient`): Mocked HTTP `401` fails immediately without calling fallback models.
- [ ] **Step 2: Run tests to verify they fail**
  - Run: `npx vitest run src/services/ai/__tests__/`
  - Expected: FAIL.
- [ ] **Step 3: Implement `grounding.ts`, versioned prompts (`v1`), and `geminiClient.ts`**
  - Use `@google/genai` `new GoogleGenAI({ apiKey, httpOptions: { timeout: 35_000 } })` and `ai.interactions.create({ model, input, response_format: { type: 'text', mime_type: 'application/json', schema } })`.
  - Pass compact wardrobe catalog JSON (metadata only, NOT base64 images) for Magic Mood and Recreate This Look so requests stay fast and token-light!
  - Wire `testGeminiConnection` into `SettingsModal` and `autoTagClothingItem` into `WardrobeScreen` (`UploadClothesModal`) in `src/App.tsx`.
- [ ] **Step 4: Run tests to verify they pass**
  - Run: `npx vitest run src/services/ai/__tests__/`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add src/services/ai src/App.tsx`
  - `git commit -m "feat: add resilient Gemini Interactions client with fallback chain and grounding guard"`

---

### Task 2: Shared `OutfitCompositionCard`, `ItemSwapSheet` & Unified `StylistScreen`

**Files:**
- Create: `src/components/stylist/OutfitCompositionCard.tsx`
- Create: `src/components/stylist/ItemSwapSheet.tsx`
- Create: `src/components/stylist/ManualOutfitBuilder.tsx`
- Create: `src/components/stylist/MagicMoodPanel.tsx`
- Create: `src/components/stylist/RecreateLookPanel.tsx`
- Create: `src/components/stylist/StylistScreen.tsx`
- Modify: `src/App.tsx`
- Test: `src/components/stylist/__tests__/StylistScreen.test.tsx`

**Interfaces:**
- Consumes: `useWardrobe`, `useAuth`, `useLanguage`, `geminiClient`, `compressImageFile`.
- Produces: `StylistScreen({ initialSubMode?, initialMood?, onSendToTryOn: (itemIds: string[], outfitName?: string) => void, onOpenSettings: () => void })`.

- [ ] **Step 1: Write failing tests in `src/components/stylist/__tests__/StylistScreen.test.tsx`**
  - Test 1: Manual Mode allows selecting items from Tops and Pants, displays them in `OutfitCompositionCard`, supports swapping/removing an item, saving the outfit, and clicking `Try This Look` (calling `onSendToTryOn` with exact `itemIds`).
  - Test 2: Magic Mood Mode enforces an in-flight lock on rapid double-click, renders 3 outfit cards with explanations, and clicking `Love` or `Not my style` records a `StyleMemoryEvent`.
  - Test 3: Recreate This Look shows matched owned pieces, alternatives, and missing pieces list from a mocked Gemini response and allows editing/sending to Try-On.
- [ ] **Step 2: Run tests to verify they fail**
  - Run: `npx vitest run src/components/stylist/__tests__/StylistScreen.test.tsx`
  - Expected: FAIL.
- [ ] **Step 3: Implement all Stylist components and wire into `src/App.tsx`**
  - Clean 3-way segmented control (`Manual` | `Magic Mood` | `Recreate`) styled with Burgundy active pill on `#EDE4DA` beige rail.
  - If Gemini API key is missing in Magic Mood or Recreate, show a friendly inline Burgundy card with a 1-tap `Open AI Settings` button.
- [ ] **Step 4: Run tests to verify they pass**
  - Run: `npx vitest run src/components/stylist/__tests__/StylistScreen.test.tsx`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add src/components/stylist src/App.tsx`
  - `git commit -m "feat: build unified Stylist screen with Manual, Magic Mood, and Recreate modes"`

---

### Task 3: Editorial `HomeScreen` Dashboard

**Files:**
- Create: `src/components/home/HomeScreen.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `useAuth`, `useWardrobe`, `useLanguage`.
- Produces: `HomeScreen({ onNavigateTab, onStartMood, onStartRecreate, onTryOnOutfit })`.

- [ ] **Step 1: Implement `src/components/home/HomeScreen.tsx`**
  - Warm time-of-day greeting (`Good morning, [Name]` / `صباح الخير، [الاسم]`) with `Your Style. Your Magic.` subtitle.
  - Horizontal **Magic Mood** quick chips (`Confident`, `Feminine`, `Elegant`, `Relaxed`, `Bold`, `Playful`, `Comfortable`) that jump straight into Stylist -> Magic Mood with that feeling pre-selected.
  - Compact 3-stat boutique bar (`Pieces`, `Outfits`, `Saved Looks`) matching the approved mockup proportions.
  - 2x2 Editorial Action Grid (`My Wardrobe`, `Magic Mood`, `Recreate a Look`, `Magic Mirror`).
  - Horizontal strip of Recent Favorite Outfits / Looks with 1-tap Try On or Favorite toggle.
- [ ] **Step 2: Wire `HomeScreen` into the `home` tab in `src/App.tsx`**
- [ ] **Step 3: Run full Vitest suite and production build**
  - Run: `npx vitest run` and `npm run build`
  - Expected: All tests PASS; zero TypeScript/Vite build errors.
- [ ] **Step 4: Commit**
  - `git add src/components/home src/App.tsx`
  - `git commit -m "feat: build editorial Home dashboard with Magic Mood quick launch"`
