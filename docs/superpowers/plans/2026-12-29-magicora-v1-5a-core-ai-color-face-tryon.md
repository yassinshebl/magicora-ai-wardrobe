# MAGiCORA v1.5A Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver MAGiCORA v1.5A: standardized upright Studio Cards (fixing tilted pants and glasses straps), visual Color Shade Palette + custom picker, saved 30 to 50 word backend `visualDescription`, Face-Only Avatar setup, simple 2-button text-only Try-On for both Face and Mannequin, Logo-only top header with Settings consolidated into Profile, First/Last Name greeting, and "Style Me" naming.

**Architecture:** Extend `WardrobeItem` and `UserProfile` with optional backwards-compatible Firestore fields (`visualDescription`, `colorHex`, `firstName`, `lastName`) validated by updated `firestore.rules` (authored via `firestore-rules-author`). Route all Studio Card and FLUX.2 Try-On prompts through deterministic shade + category framing helpers so visual Studio Cards stay clean for the user while FLUX.2 receives only 1 base image (close-up face portrait OR white mannequin) plus rich backend garment descriptions.

**Tech Stack:** React 19, TypeScript, Vite 6, Tailwind CSS 4, Firebase Firestore + Hosting (Spark), `@google/genai` Interactions API, Cloudflare Workers AI (`@cf/black-forest-labs/flux-1-schnell`), `@gradio/client` (`black-forest-labs/FLUX.2-klein-9B` -> `4B`), Vitest + Testing Library.

**Spec:** [docs/superpowers/specs/2026-12-29-magicora-v1-5a-core-ai-color-face-tryon-design.md](../../specs/2026-12-29-magicora-v1-5a-core-ai-color-face-tryon-design.md)

## Global Constraints

- Free-tier stack only: Firebase Hosting (Spark), Cloud Firestore (no Storage), Cloudflare Workers AI, Hugging Face ZeroGPU (`FLUX.2-klein-9B` -> `4B`), Gemini Interactions API.
- Mobile-first (`360 x 800`), bilingual English (LTR) + Arabic (RTL), 44px minimum touch targets.
- Strict backwards compatibility: existing Firestore user profiles and wardrobe items without `firstName`, `lastName`, `visualDescription`, or `colorHex` must continue loading and working with zero errors.
- Any `firestore.rules` changes MUST be authored by the `firestore-rules-author` specialist subagent, never hand-edited in the main agent.
- Public GitHub repo: never commit secrets, API keys, HF tokens, Worker URLs/keys, or untracked personal photos (`test_images/`, `inspirations/`).
- UI never shows raw `#RRGGBB` hex codes or technical words like `"compressed"` / `"KB"` to the user; hex stays internal to swatches and backend AI prompts.
- All user-facing docs, commits, and comments use simple B2 English with zero em dashes.

## Review Focus

1. **Legacy wardrobe items with no `visualDescription` or `colorHex`:** Try-On and `ItemDetailModal` Redraw must fall back gracefully to `${color} ${name} (${category})` (or expand via Gemini when redrawing) without sending `undefined` to Firestore or crashing. (Pinned in Task 1, Task 3, Task 4.)
2. **Arabic UI + custom hex shade pick:** When a user is in Arabic (`lang === 'ar'`) and selects a preset swatch or custom `<input type="color">` hex, the visible color text stays clean human-readable Arabic/English (zero raw `#RRGGBB` hex string shown in the text input) while Cloudflare Studio Cards and FLUX.2 Try-On still receive an accurate English shade description + hex reference. (Pinned in Task 1, Task 2, Task 3.)
3. **Color-only edit vs. name/category edit on Studio Card Redraw:** Changing ONLY the color shade must preserve Gemini's 30 to 50 word cut/fabric `visualDescription` while overriding the shade; changing `name` or `category` must rebuild the subject cleanly so stale details do not contradict the edited item. (Pinned in Task 1, Task 3.)
4. **Eyewear and hard accessories vs. garments in Studio Card generation:** Glasses/sunglasses/jewelry must never receive `"fabric"` wording, straps, cords, or headbands, while pants/tops/dresses must enforce 0-degree upright symmetrical vertical framing. (Pinned in Task 2.)
5. **Users with a saved face photo arriving at Try-On from Style Me / Recreate:** Must never auto-start a ZeroGPU call; must display the clear 2-button choice (On Me vs. White Mannequin) before Generate. Users without a face photo also wait for 1-tap Generate Look so accidental clicks never burn daily free quota. (Pinned in Task 4.)

---

### Task 1: Color Shade System, Domain Types & Firestore Rules

**Files:**
- Create: `src/utils/colorShades.ts`
- Create: `src/utils/__tests__/colorShades.test.ts`
- Modify: `src/types/domain.ts`
- Modify: `src/services/data/firebaseRepository.ts`
- Modify: `firestore.rules` (delegated strictly to `firestore-rules-author` subagent)

**Interfaces:**
- Produces in `src/utils/colorShades.ts`:
  - `export interface FashionColorShade { id: string; hex: string; en: string; ar: string; promptName: string; }`
  - `export const FASHION_COLOR_SHADES: readonly FashionColorShade[]` (24 curated shades)
  - `export function normalizeHex(raw: string | null | undefined): string | null`
  - `export function describeHexShade(hex: string): { en: string; ar: string; promptName: string }`
  - `export function resolveShadePromptPhrase(params: { color?: string; colorHex?: string }): string`
  - `export function applyColorOverrideToDescription(baseDescription: string, params: { color?: string; colorHex?: string }): string`
  - `export function getFirstName(profile?: { firstName?: string; displayName?: string } | null, fallbackName?: string | null): string`
- Produces in `src/types/domain.ts`:
  - `UserProfile` adds optional `firstName?: string; lastName?: string;`
  - `WardrobeItem` adds optional `visualDescription?: string; colorHex?: string;`

- [ ] **Step 1: Write failing tests in `src/utils/__tests__/colorShades.test.ts`**

Assert:
- `FASHION_COLOR_SHADES` has 24 unique valid `#RRGGBB` entries with non-empty `en`, `ar`, and `promptName`.
- `describeHexShade('#C99297')` returns a clean dusty-rose/pink English + Arabic shade name (never containing `#`).
- `resolveShadePromptPhrase({ color: 'وردي غامق', colorHex: '#C99297' })` returns an English shade descriptor referencing the exact hex for backend prompts even when `color` is Arabic.
- `applyColorOverrideToDescription('oversized boxy cotton crewneck sweatshirt with ribbed cuffs', { color: 'Sage Olive', colorHex: '#6F7F5C' })` preserves `'boxy cotton crewneck sweatshirt with ribbed cuffs'` while placing the exact Sage Olive shade override first.
- `getFirstName({ firstName: 'Yassin', displayName: 'Yassin Shebl' }) === 'Yassin'`, `getFirstName({ displayName: 'Yassin Shebl' }) === 'Yassin'`, and `getFirstName(null, 'Sara Ahmed') === 'Sara'`.

- [ ] **Step 2: Run test to verify RED**

Run: `npx vitest run src/utils/__tests__/colorShades.test.ts`
Expected: FAIL because `colorShades.ts` does not exist yet.

- [ ] **Step 3: Implement `src/utils/colorShades.ts`, update `src/types/domain.ts`, and update `src/services/data/firebaseRepository.ts`**

- Implement the 24 curated fashion shades and deterministic RGB->HSL shade classifier in `src/utils/colorShades.ts`.
- Add optional `firstName`, `lastName` to `UserProfile` and optional `visualDescription`, `colorHex` to `WardrobeItem`.
- Update `saveProfile` and `addWardrobeItem` / `updateWardrobeItem` in `firebaseRepository.ts` to strip `undefined` cleanly so optional fields are omitted when unset (preserving backwards compatibility with Firestore rules).

- [ ] **Step 4: Delegate `firestore.rules` update to `firestore-rules-author` subagent**

Invoke `firestore-rules-author` with exact schema changes:
- `isValidUserProfile`: allow optional `firstName` (`string`, `<= 60` chars) and `lastName` (`string`, `<= 60` chars).
- `isValidWardrobeItem`: allow optional `visualDescription` (`string`, `<= 400` chars) and `colorHex` (`string`, `<= 16` chars).

- [ ] **Step 5: Run tests to verify GREEN**

Run: `npx vitest run src/utils/__tests__/colorShades.test.ts`
Expected: PASS (all tests green).

- [ ] **Step 6: Commit**

```powershell
git add src/utils/colorShades.ts src/utils/__tests__/colorShades.test.ts src/types/domain.ts src/services/data/firebaseRepository.ts firestore.rules
git commit -m "feat: add fashion color shade utilities, optional profile/item fields, and Firestore rules"
```

---

### Task 2: Standardized Studio Card Prompts & 30 to 50 Word Gemini Descriptions

**Files:**
- Modify: `src/services/ai/studioCatalogService.ts`
- Modify: `src/services/ai/__tests__/studioCatalogService.test.ts`
- Modify: `src/services/ai/prompts/closetScan.v1.ts`
- Modify: `src/services/ai/geminiClient.ts`
- Modify: `src/services/ai/__tests__/geminiClient.test.ts`

**Interfaces:**
- Consumes from Task 1: `resolveShadePromptPhrase`, `applyColorOverrideToDescription` from `src/utils/colorShades.ts`.
- Produces in `src/services/ai/studioCatalogService.ts`:
  - `buildCatalogFlatLayPrompt(visualDescription: string, category: ClothingCategory, variation?: number, shade?: { color?: string; colorHex?: string }): string`
  - `generateStudioCatalogCard(params: { visualDescription: string; category: ClothingCategory; color?: string; colorHex?: string; variation?: number; timeoutMs?: number }): Promise<StudioCatalogCardResult | null>`

- [ ] **Step 1: Write failing tests in `studioCatalogService.test.ts` and `geminiClient.test.ts`**

Assert in `studioCatalogService.test.ts`:
- Clothing categories (`pants`, `tops`) include `'upright'`, `'0-degree'` or `'straight vertical'`, `'never tilted'`, `'even white margin'`, and `'centered'`.
- Eyewear (`category: 'accessories'`, description mentioning `'black optical glasses'`) includes `'no strap'`, `'no cord'`, `'no headband'`, and does NOT contain `'fabric detail'`.
- Passing `{ color: 'Dusty Rose', colorHex: '#C99297' }` injects the exact shade phrase into the generated flat-lay prompt.
Assert in `geminiClient.test.ts`:
- `detectClosetPiecesFromPhoto` and `describeClothingPiecesFromText` preserve up to 400 characters of Gemini's 30 to 50 word `visualDescription` (instead of truncating at 260).

- [ ] **Step 2: Run tests to verify RED**

Run: `npx vitest run src/services/ai/__tests__/studioCatalogService.test.ts src/services/ai/__tests__/geminiClient.test.ts`
Expected: FAIL on the new assertions.

- [ ] **Step 3: Implement standardized per-category prompts and 30 to 50 word scan prompts**

- Update `studioCatalogService.ts` with category-specific framing groups (garments, scarves, eyewear, hard accessories/jewelry, shoes/bags) and exact shade prompt injection.
- Update `closetScan.v1.ts` to request 30 to 50 word English `visualDescription` detailing cut, silhouette, fit, shade, fabric/material, neckline/sleeves/hem, and hardware with zero person/hanger/background mentions.
- Update `geminiClient.ts` `normalizeDetectedItems` to clamp `visualDescription` to 400 chars and deduplicate `styleTags` before `.slice(0, 3)`.

- [ ] **Step 4: Run tests to verify GREEN**

Run: `npx vitest run src/services/ai/__tests__/studioCatalogService.test.ts src/services/ai/__tests__/geminiClient.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/services/ai/studioCatalogService.ts src/services/ai/__tests__/studioCatalogService.test.ts src/services/ai/prompts/closetScan.v1.ts src/services/ai/geminiClient.ts src/services/ai/__tests__/geminiClient.test.ts
git commit -m "feat: standardize upright Studio Card prompts, fix eyewear artifacts, and enrich 30-50 word descriptions"
```

---

### Task 3: Color Shade Picker UI & Closet Add/Edit Redraw

**Files:**
- Create: `src/components/wardrobe/ColorShadePicker.tsx`
- Create: `src/components/wardrobe/__tests__/ColorShadePicker.test.tsx`
- Modify: `src/components/wardrobe/UploadClothesModal.tsx`
- Modify: `src/components/wardrobe/ItemDetailModal.tsx`
- Modify: `src/components/wardrobe/WardrobeScreen.tsx`
- Modify: `src/components/wardrobe/__tests__/WardrobeScreen.test.tsx`

**Interfaces:**
- Consumes from Task 1 & 2: `FASHION_COLOR_SHADES`, `describeHexShade`, `applyColorOverrideToDescription`, `generateStudioCatalogCard`.
- Produces in `src/components/wardrobe/ColorShadePicker.tsx`:
  - `ColorShadePicker({ color, colorHex, onChange, compact }: { color: string; colorHex?: string; onChange: (next: { color: string; colorHex?: string }) => void; compact?: boolean })`

- [ ] **Step 1: Write failing tests in `ColorShadePicker.test.tsx` and `WardrobeScreen.test.tsx`**

Assert in `ColorShadePicker.test.tsx`:
- Clicking a curated swatch (e.g. `Dusty Rose`) calls `onChange` with `{ color: 'Dusty Rose', colorHex: '#C99297' }` (and shows `'Dusty Rose'` without any `#` hex string in the text input).
- Picking a custom hex via `<input type="color">` calls `onChange` with a clean human-readable shade name (never containing `#`) plus the exact chosen `colorHex`.
Assert in `WardrobeScreen.test.tsx`:
- Editing ONLY the color shade in `UploadClothesModal` preserves Gemini's original 30 to 50 word `visualDescription` silhouette/fabric while overriding the color shade on Redraw and saving `visualDescription` + `colorHex` onto the saved `NewWardrobeItem`.
- Editing `name` or `category` still rebuilds the subject description cleanly so stale wording is not sent on Redraw.
- Opening an existing item in `ItemDetailModal` shows `ColorShadePicker` and a **Redraw Studio Card** button (no Crop button), redraws the Studio Card using the selected shade, and saves `imageDataUrl`, `byteSize`, `visualDescription`, and `colorHex`.

- [ ] **Step 2: Run tests to verify RED**

Run: `npx vitest run src/components/wardrobe/__tests__/ColorShadePicker.test.tsx src/components/wardrobe/__tests__/WardrobeScreen.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `ColorShadePicker.tsx`, integrate into `UploadClothesModal.tsx`, upgrade `ItemDetailModal.tsx`, and wire `WardrobeScreen.tsx`**

- Build `ColorShadePicker.tsx` with 24 accessible swatches, native `<input type="color">` custom picker, and clean shade name input (never placing `#RRGGBB` in the visible text input).
- In `UploadClothesModal.tsx`: track `colorHex` and separate `colorEdited` from `identityEdited` (`name`/`category`) so color-only edits keep Gemini's 30 to 50 word `visualDescription` via `applyColorOverrideToDescription`, and save `visualDescription` + `colorHex` on `Finish & Save`.
- In `ItemDetailModal.tsx`: replace Crop with square white Studio Card preview, `ColorShadePicker`, and 1-tap **Redraw Studio Card** (expanding legacy items via `onDescribeFromText` if `visualDescription` is absent and `onDescribeFromText` is provided, falling back cleanly otherwise).
- Thread `onDescribeFromText` and `onGenerateStudioCard` from `WardrobeScreen.tsx` to `ItemDetailModal.tsx`.

- [ ] **Step 4: Run tests to verify GREEN**

Run: `npx vitest run src/components/wardrobe/__tests__/ColorShadePicker.test.tsx src/components/wardrobe/__tests__/WardrobeScreen.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/components/wardrobe/ColorShadePicker.tsx src/components/wardrobe/__tests__/ColorShadePicker.test.tsx src/components/wardrobe/UploadClothesModal.tsx src/components/wardrobe/ItemDetailModal.tsx src/components/wardrobe/WardrobeScreen.tsx src/components/wardrobe/__tests__/WardrobeScreen.test.tsx
git commit -m "feat: add visual ColorShadePicker, preserve rich descriptions on color edits, and add Redraw in item detail"
```

---

### Task 4: 1-Image Text-Only FLUX.2 Try-On Engine & Simple 2-Button Chooser

**Files:**
- Modify: `src/services/ai/prompts/fluxTryOn.v1.ts`
- Modify: `src/services/ai/hfTryOnService.ts`
- Modify: `src/services/ai/__tests__/hfTryOnService.test.ts`
- Modify: `src/components/tryon/TryOnScreen.tsx`
- Modify: `src/components/tryon/__tests__/TryOnScreen.test.tsx`

**Interfaces:**
- Consumes from Task 1: `resolveShadePromptPhrase`, `applyColorOverrideToDescription`.
- Produces in `src/services/ai/prompts/fluxTryOn.v1.ts`:
  - `buildFluxTryOnPromptV1(params: { baseMode: 'studio' | 'user'; items: WardrobeItem[]; preferences?: UserPreferences }): string`
- Produces in `src/components/tryon/TryOnScreen.tsx`:
  - Removes `autoStartToken` / `onConsumeAutoStartToken` props (never auto-generates on navigation).

- [ ] **Step 1: Write failing tests in `hfTryOnService.test.ts` and `TryOnScreen.test.tsx`**

Assert in `hfTryOnService.test.ts`:
- In BOTH `user` mode (face portrait) and `studio` mode (white mannequin), `input_images` contains **exactly 1 image** (the base face portrait or mannequin), NEVER garment card blobs.
- The FLUX.2 prompt includes each item's stored 30 to 50 word `visualDescription` (plus exact shade if `colorHex` is present), and falls back cleanly to `${color} ${name} (${category})` for legacy items without `visualDescription`.
- In `user` mode, prompt instructs FLUX.2 to build a full-body lookbook photo preserving the exact face/hair/hijab from the close-up portrait in Image 1 with saved height/weight/gender/hijab proportions.
- Only `FLUX.2-klein-9B` -> `FLUX.2-klein-4B` are called (zero calls to legacy `Leffa`/`OOTDiffusion`/`IDM-VTON`), while `daily_limit` and `quota_busy` errors still map accurately.
Assert in `TryOnScreen.test.tsx`:
- When `avatar` exists and `preselectedItemIds` are passed, `generateTryOnFn` is NOT called automatically; both **"On Me (My Face)"** and **"White Mannequin"** cards render with clear explanations, and tapping White Mannequin then Generate calls `generateTryOnFn` with `baseMode: 'studio'`.
- When `avatar` is null, defaults cleanly to White Mannequin without the 2-button chooser, does NOT auto-generate on mount, and waits for tap on Generate Look.

- [ ] **Step 2: Run tests to verify RED**

Run: `npx vitest run src/services/ai/__tests__/hfTryOnService.test.ts src/components/tryon/__tests__/TryOnScreen.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement 1-image text-only FLUX.2 engine and 2-button Try-On UX**

- Update `fluxTryOn.v1.ts` to build rich text-only outfit prompts from `item.visualDescription` (or fallback) + exact shade descriptor, tailored cleanly for close-up Face Selfie (`user` mode) vs. faceless White Boutique Mannequin (`studio` mode).
- Update `hfTryOnService.ts` to send `[personBlob]` only, use `FLUX.2-klein-9B` -> `FLUX.2-klein-4B`, and drop the legacy 2D garment-warping fallback chain.
- Rebuild `TryOnScreen.tsx` with the clean 2-button layout when `avatar` exists, direct White Mannequin layout with subtle Profile link when `!avatar`, collapsible `"Customize mannequin"` controls, and no auto-start effect.

- [ ] **Step 4: Run tests to verify GREEN**

Run: `npx vitest run src/services/ai/__tests__/hfTryOnService.test.ts src/components/tryon/__tests__/TryOnScreen.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/services/ai/prompts/fluxTryOn.v1.ts src/services/ai/hfTryOnService.ts src/services/ai/__tests__/hfTryOnService.test.ts src/components/tryon/TryOnScreen.tsx src/components/tryon/__tests__/TryOnScreen.test.tsx
git commit -m "feat: switch Magic Mirror to 1-image text-only FLUX.2 and simple 2-button chooser"
```

---

### Task 5: Face-Only Avatar, Logo-Only Header, Profile Hub, First/Last Name & "Style Me" Copy

**Files:**
- Modify: `src/i18n/translations.ts`
- Modify: `src/components/profile/AvatarPoseGuide.tsx`
- Modify: `src/components/onboarding/ProfileSetupFlow.tsx`
- Modify: `src/components/onboarding/__tests__/ProfileSetupFlow.test.tsx`
- Modify: `src/components/profile/ProfileScreen.tsx`
- Modify: `src/components/profile/__tests__/ProfileScreen.test.tsx`
- Modify: `src/components/layout/AppShell.tsx`
- Modify: `src/components/layout/__tests__/AppShell.test.tsx`
- Modify: `src/components/home/HomeScreen.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes from Task 1: `getFirstName` from `src/utils/colorShades.ts`, `UserProfile.firstName` / `lastName`.
- Produces in `src/components/layout/AppShell.tsx`:
  - `AppShell({ activeTab, onSelectTab, demoMode, children })` (logo-only header, no `onOpenSettings` button).
- Produces in `src/components/profile/ProfileScreen.tsx`:
  - `ProfileScreen({ onTryOnOutfit, onSignOut, onReplayTour })` (hosts Language toggle, First/Last Name editing, Replay Welcome Tour, Account/Sign Out).

- [ ] **Step 1: Write failing tests in `AppShell.test.tsx`, `ProfileSetupFlow.test.tsx`, and `ProfileScreen.test.tsx`**

Assert:
- `AppShell.test.tsx`: header contains the MAGiCORA logo, does NOT render a Settings button or top-bar Language toggle, and BottomNav labels the stylist tab `"Style Me"` (`"نسّق لي"` in Arabic).
- `ProfileSetupFlow.test.tsx`: Step 1 renders separate First Name and Last Name inputs and saves both (`firstName`, `lastName`, `displayName`); Step 2 displays the Face Portrait guide (no full-body backdrop stripping); Step 3 labels gender cleanly as `"Gender (optional)"` (not `"Style Category / Gender"`).
- `ProfileScreen.test.tsx`: renders Language switcher (`English` / `العربية`), First/Last Name inputs, Replay Welcome Tour, Sign Out, clear Style Memory explanation, Face Portrait guide (no `"Apply White Studio Backdrop"`), and zero `"Compressed"` or `"KB"` text.

- [ ] **Step 2: Run tests to verify RED**

Run: `npx vitest run src/components/layout/__tests__/AppShell.test.tsx src/components/onboarding/__tests__/ProfileSetupFlow.test.tsx src/components/profile/__tests__/ProfileScreen.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement Face-Only Avatar, Logo-Only Header, Profile Hub, First/Last Name & "Style Me" Copy**

- Update `src/i18n/translations.ts` (EN + AR):
  - Rename `nav.stylist` / `stylist.title` to `"Style Me"` / `"نسّق لي"`.
  - Rename `profile.gender` to `"Gender (optional)"` / `"النوع (اختياري)"`.
  - Replace `pose.*` copy with crisp Face Portrait selfie guide tips (head-and-shoulders SVG in `AvatarPoseGuide.tsx`).
  - Remove every `"compressed"` / `"KB"` phrase from `gallery.slide1Desc`, `wardrobe.multiHint`, and `ProfileScreen.tsx`.
  - Update `wardrobe.textEntryPlaceholder` with a clear comma + `"and"` multi-item example.
  - Add clean EN + AR keys for First Name, Last Name, 2-button Try-On chooser, Color Shade Picker, Redraw Studio Card, and Profile Settings & Account.
- Update `ProfileSetupFlow.tsx` and `ProfileScreen.tsx` to use direct face selfie upload (dropping `prepareStudioAvatar` and `"Apply White Studio Backdrop"`), add First/Last Name inputs, and consolidate Language + Replay Tour + Sign Out inside `ProfileScreen.tsx`.
- Simplify `AppShell.tsx` top header to show only `<MagicoraLogo variant="horizontal" />` (and demo badge in demo mode).
- Update `HomeScreen.tsx` greeting to use `getFirstName(profile, user)` (`Good day, Yassin`).
- Update `App.tsx` to wire `onSignOut` and `onReplayTour` into `ProfileScreen`, remove `SettingsModal` and `tryOnAutoStartToken`, and pass `onDescribeFromText` cleanly.

- [ ] **Step 4: Run tests to verify GREEN**

Run: `npx vitest run`
Expected: ALL test files pass (verify zero regressions across the entire suite, including `SettingsModal.test.tsx` if still kept or cleaned up properly).

- [ ] **Step 5: Commit**

```powershell
git add src/i18n/translations.ts src/components/profile/AvatarPoseGuide.tsx src/components/onboarding/ProfileSetupFlow.tsx src/components/onboarding/__tests__/ProfileSetupFlow.test.tsx src/components/profile/ProfileScreen.tsx src/components/profile/__tests__/ProfileScreen.test.tsx src/components/layout/AppShell.tsx src/components/layout/__tests__/AppShell.test.tsx src/components/home/HomeScreen.tsx src/App.tsx
git commit -m "feat: switch to face-only avatar, logo-only header, Profile settings hub, first name greeting, and Style Me copy"
```

---

### Task 6: Whole-Branch Code Review, Full Verification, Firestore Rules & Hosting Deploy

**Files:**
- Review whole v1.5A range (`git diff <merge-base>..HEAD`)

- [ ] **Step 1: Dispatch fresh `pro` whole-branch code reviewer**

Run fresh `research` subagent on `Model: "pro"` with the full diff, spec, plan, and Review Focus list.

- [ ] **Step 2: Fix any Critical/Important findings via RED -> GREEN TDD**

Write failing test first for every Critical/Important finding, fix minimally, verify GREEN, and commit. Ledger Minor findings for transparent reporting.

- [ ] **Step 3: Full Verification Suite & Production Build**

Run: `npx vitest run; if ($?) { npm run build }`
Expected: All test files pass, 0 TypeScript errors, clean Vite PWA build.

- [ ] **Step 4: Deploy Firestore Rules and Firebase Hosting Live**

Run: `npx -y firebase-tools@latest deploy --only firestore:rules,hosting --project magicora-9b6a2 --non-interactive`
Expected: Both `firestore.rules` and `hosting` release cleanly to `https://magicora-9b6a2.web.app`.
