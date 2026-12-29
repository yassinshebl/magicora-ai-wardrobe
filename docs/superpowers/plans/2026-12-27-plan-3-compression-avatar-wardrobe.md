# MAGiCORA Plan 3: Image Compression, Avatar Setup & Digital Wardrobe Gallery

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the client-side Canvas image compression pipeline (`< 300 KB` raw / `< 410 KB` Base64), Avatar & Style Profile (Magic DNA) management, and the 6-category Digital Wardrobe Gallery with multi-image upload, favorites, editing, and optional Gemini auto-tagging hook.

**Architecture:** `src/utils/imageCompression.ts` handles proportional resizing and iterative WebP/JPEG compression so no image ever threatens Firestore's 1 MiB document limit. `useWardrobe` and `useAvatar` hooks wrap `AppRepository` state cleanly so Home, Wardrobe, Stylist, Try-On, and Profile stay synchronized without prop drilling.

**Tech Stack:** React 19, TypeScript, HTML5 Canvas API, Tailwind CSS, `lucide-react`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-27-magicora-design.md`

## Global Constraints

- Every saved image (avatar, wardrobe item, try-on render) MUST be compressed client-side to `< 300 KB` raw bytes (Base64 data URL `<= 420 KB`) before saving to Firestore.
- Exactly 6 wardrobe categories: `tops`, `jackets`, `pants`, `shoes`, `bags`, `jewelry` (plus `all` filter tab).
- Wardrobe grid uses 2 columns at `360px` width with consistent `3:4` portrait image cards and `object-contain` framing on soft warm-beige `#EDE4DA` backdrops.
- Avatar upload records explicit user consent timestamp before Virtual Try-On use and provides Upload, Replace, and Remove controls.
- Multi-image upload supports selecting 1 to 10 photos at once, showing compressed file size per item and editable name, category, color, and style tags (`vintage`, `streetwear`, `classic`, `casual`, `formal`, `minimal`).

## Review Focus

- Uploading a non-image file (e.g., `.pdf` or `.txt`) must be rejected with a clear localized error message without crashing the upload sheet.
- An extremely large photo (e.g., 12 MP / 8 MB) must iteratively scale down and step quality until raw bytes fall strictly below `300 KB`, returning its exact `byteSize`.
- Deleting a wardrobe item must ask for confirmation and update the gallery immediately without leaving ghost cards.
- Filtering by category AND toggling Favorites-only simultaneously must combine both filters accurately and show the warm empty-state message when zero items match.
- Editing an existing wardrobe item's name, category, color, or style tags must persist through `AppRepository` without re-uploading or corrupting the stored image.

---

## File Structure

- `src/utils/imageCompression.ts`
- `src/context/WardrobeContext.tsx` (manages wardrobe items, avatar, outfits, looks, styleMemory from `AppRepository`)
- `src/components/wardrobe/WardrobeScreen.tsx`
- `src/components/wardrobe/WardrobeCard.tsx`
- `src/components/wardrobe/UploadClothesModal.tsx` (camera/gallery/multi-image + live KB badge + optional AI auto-fill button)
- `src/components/wardrobe/ItemDetailModal.tsx` (view/edit/favorite/delete)
- `src/components/profile/ProfileScreen.tsx` (Avatar upload/replace/remove, Magic DNA preferences, Saved Looks preview, Style Memory reset)
- Tests: `src/utils/__tests__/imageCompression.test.ts`, `src/components/wardrobe/__tests__/WardrobeScreen.test.tsx`

---

### Task 1: Client-Side Image Compression Pipeline

**Files:**
- Create: `src/utils/imageCompression.ts`
- Test: `src/utils/__tests__/imageCompression.test.ts`

**Interfaces:**
- Produces: `CompressedImageResult` (`{ dataUrl: string; mimeType: 'image/webp' | 'image/jpeg'; byteSize: number; width: number; height: number }`), `calculateProportionalSize(width: number, height: number, maxDimension: number)`, `estimateBase64ByteSize(dataUrl: string)`, `validateImageFile(file: File): { valid: boolean; reason?: 'type' | 'empty' }`, `compressImageFile(file: File, options?: { maxDimension?: number; maxBytes?: number }): Promise<CompressedImageResult>`, `compressDataUrl(dataUrl: string, options?: { maxDimension?: number; maxBytes?: number }): Promise<CompressedImageResult>`.

- [ ] **Step 1: Write failing tests in `src/utils/__tests__/imageCompression.test.ts`**
  - Test 1: `calculateProportionalSize(3000, 4000, 900)` returns `{ width: 675, height: 900 }` and never upscales smaller images (`400 x 500` stays `400 x 500`).
  - Test 2: `validateImageFile` rejects `application/pdf` (`reason: 'type'`) and zero-byte files (`reason: 'empty'`), and accepts `image/jpeg`, `image/png`, `image/webp`.
  - Test 3: `estimateBase64ByteSize` accurately computes decoded byte count from a `data:image/jpeg;base64,...` string.
  - Test 4: `compressImageFile` iteratively steps quality (`0.82 -> 0.72 -> 0.62 -> 0.50 -> 0.40`) and shrinks dimensions if needed until `byteSize <= maxBytes` (300 KB default), using mocked Canvas in jsdom.
- [ ] **Step 2: Run tests to verify they fail**
  - Run: `npx vitest run src/utils/__tests__/imageCompression.test.ts`
  - Expected: FAIL.
- [ ] **Step 3: Implement `src/utils/imageCompression.ts`**
  - Auto-detect WebP Canvas encoding support with clean JPEG fallback.
- [ ] **Step 4: Run tests to verify they pass**
  - Run: `npx vitest run src/utils/__tests__/imageCompression.test.ts`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add src/utils/imageCompression.ts src/utils/__tests__/imageCompression.test.ts`
  - `git commit -m "feat: add client-side Canvas image compression under 300KB"`

---

### Task 2: `WardrobeContext` Shared State Store

**Files:**
- Create: `src/context/WardrobeContext.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `useAuth` from `src/context/AuthContext.tsx`, `AppRepository`, domain types from `src/types/domain.ts`, `triggerN8nEvent` from `src/services/n8n/webhookClient.ts`.
- Produces: `WardrobeProvider`, `useWardrobe()` exposing `{ items, avatar, outfits, looks, styleMemory, loading, addItem, updateItem, deleteItem, toggleItemFavorite, saveAvatar, deleteAvatar, saveOutfit, toggleOutfitFavorite, deleteOutfit, saveLook, toggleLookFavorite, deleteLook, recordStyleMemory, resetStyleMemory, reloadAll }`.

- [ ] **Step 1: Implement `src/context/WardrobeContext.tsx`**
  - Load user's wardrobe, avatar, outfits, looks, and styleMemory when `auth.status === 'ready'`.
  - Optimistically update local React state after repository writes so UI feels snappy on mobile.
  - Trigger optional non-blocking `triggerN8nEvent` when an outfit or try-on look is saved or favorited.
- [ ] **Step 2: Wrap authenticated app inside `WardrobeProvider` in `src/App.tsx`**
- [ ] **Step 3: Verify TypeScript compilation**
  - Run: `npx tsc --noEmit`
  - Expected: Exit code 0.
- [ ] **Step 4: Commit**
  - `git add src/context/WardrobeContext.tsx src/App.tsx`
  - `git commit -m "feat: add shared WardrobeContext state store"`

---

### Task 3: Digital Wardrobe Gallery, Multi-Image Upload & Item Editor

**Files:**
- Create: `src/components/wardrobe/WardrobeCard.tsx`
- Create: `src/components/wardrobe/UploadClothesModal.tsx`
- Create: `src/components/wardrobe/ItemDetailModal.tsx`
- Create: `src/components/wardrobe/WardrobeScreen.tsx`
- Modify: `src/App.tsx`
- Test: `src/components/wardrobe/__tests__/WardrobeScreen.test.tsx`

**Interfaces:**
- Consumes: `useWardrobe`, `useLanguage`, `compressImageFile`, `validateImageFile`, optional `onAutoTagImage?: (dataUrl: string) => Promise<AutoTagResult>` prop (wired in Plan 4).
- Produces: `WardrobeScreen({ onAutoTagImage? })`, `WardrobeCard({ item, onSelect, onToggleFavorite })`.

- [ ] **Step 1: Write failing tests in `src/components/wardrobe/__tests__/WardrobeScreen.test.tsx`**
  - Test 1: Renders empty state copy when wardrobe has 0 items and displays the `Add Clothes` floating action button.
  - Test 2: Category chip filtering (`Tops`, `Jackets`, `Pants`, `Shoes`, `Bags`, `Jewelry`) + Favorites-only toggle accurately filters displayed items.
  - Test 3: Tapping an item opens `ItemDetailModal`, allows updating name/style tags, and persists changes; deleting asks confirmation and removes the item.
- [ ] **Step 2: Run tests to verify they fail**
  - Run: `npx vitest run src/components/wardrobe/__tests__/WardrobeScreen.test.tsx`
  - Expected: FAIL.
- [ ] **Step 3: Implement `WardrobeCard`, `UploadClothesModal`, `ItemDetailModal`, and `WardrobeScreen`**
  - 2-column `3:4` portrait grid at `360px` (`sm:grid-cols-3 md:grid-cols-4`), crisp white cards with `#EDE4DA` image framing, top-end heart toggle, category + color metadata, and Burgundy floating `+ Add Clothes` button above the bottom nav.
  - `UploadClothesModal` supports Camera (`capture="environment"`), Gallery, and Multi-Image file input (`multiple`), compresses each selected photo, shows live `KB` badge, lets user edit name/category/color/style tags, and includes an `"Auto-Fill with AI"` button (enabled when API key exists).
- [ ] **Step 4: Run tests to verify they pass**
  - Run: `npx vitest run src/components/wardrobe/__tests__/WardrobeScreen.test.tsx`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add src/components/wardrobe src/App.tsx`
  - `git commit -m "feat: build 6-category Wardrobe gallery with multi-image compression upload"`

---

### Task 4: Avatar Setup & Style Profile (Magic DNA) Screen

**Files:**
- Create: `src/components/profile/ProfileScreen.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `useAuth`, `useWardrobe`, `useLanguage`, `compressImageFile`.
- Produces: `ProfileScreen({ onOpenSettings, onTryOnOutfit })`.

- [ ] **Step 1: Implement `src/components/profile/ProfileScreen.tsx`**
  - **Base Avatar Card:** 3:4 full-body preview, Upload / Replace / Remove buttons, compressed size indicator, and privacy note ("Private to your account").
  - **Magic DNA Section:** Selectable favorite colors, preferred styles (`vintage`, `streetwear`, `classic`, `casual`, `formal`, `minimal`), and preferred fit (`tailored`, `relaxed`, `oversized`, `balanced`), saved via `repository.saveProfile`.
  - **Style Memory Control:** Shows count of learned feedback events + "Reset Style Memory" button with confirmation.
  - **Saved Outfits & Favorite Looks Strip:** Preview saved outfits (with favorite toggle and quick "Try On" button) and saved Try-On renders.
- [ ] **Step 2: Wire `ProfileScreen` into the `profile` tab in `src/App.tsx`**
- [ ] **Step 3: Run full test suite and build**
  - Run: `npx vitest run` and `npm run build`
  - Expected: All tests PASS; build succeeds cleanly.
- [ ] **Step 4: Commit**
  - `git add src/components/profile src/App.tsx`
  - `git commit -m "feat: build Style Profile, Avatar management, and Magic DNA preferences"`
