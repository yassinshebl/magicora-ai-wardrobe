# MAGiCORA v1.4 Implementation Plan

> **For agentic workers:** Execute task-by-task using Native TDD (`superpowers:executing-plans`), followed by one fresh `pro` whole-branch code review and live Firebase Hosting deploy.

**Goal:** Deliver the unified 2-step Studio-Card-only Add Clothes flow (Photo/Camera + Text, up to 15 pieces, checklist before generation, Redraw, compact expandable style tags), category placeholder SVGs with silent background auto-upgrade, and 15-second onboarding skip.

**Spec:** `docs/superpowers/specs/2026-12-29-magicora-v1-4-effortless-closet-upload-design.md`

## Global Constraints
- Zero Hugging Face ZeroGPU calls on wardrobe uploads.
- Zero `firestore.rules` or Firestore document schema changes.
- Bilingual EN (LTR) + AR (RTL) copy for every new string.
- Never save raw messy photos when Cloudflare fails — use crisp category placeholder SVGs that auto-upgrade on next open.

## Review Focus
- Enforcing the 15-piece cap cleanly across initial scan + "Missing a piece?" additions (never exceeding 15 pieces in one session).
- Guarding all async Gemini + Cloudflare calls against modal close/reopen/unmount via `sessionRef` and `mountedRef`.
- Stopping background placeholder auto-upgrade on the first failed Worker call (rate limit / offline) and never re-attempting the same item twice in one session.
- Ensuring `Redraw` actually produces a fresh prompt variation (even with an already-deployed `worker.js` that only reads `prompt`) and uses the user's edited Name/Color/Category.
- Keeping placeholder SVGs strictly `data:image/svg+xml;base64,...` under 5KB so Firestore rules always accept them.

---

### Task 1: Category Placeholder SVG Utility + Background Auto-Upgrade Hook
- Create `src/utils/categoryPlaceholder.ts` (`createCategoryPlaceholder`, `isCategoryPlaceholderDataUrl`)
- Create `src/utils/__tests__/categoryPlaceholder.test.ts`
- Update `src/services/ai/studioCatalogService.ts` (`variation?: number` support for Redraw)
- Create `src/hooks/usePlaceholderAutoUpgrade.ts` + `src/hooks/__tests__/usePlaceholderAutoUpgrade.test.ts`
- Wire hook into `src/App.tsx`

### Task 2: Unified Gemini Photo & Text Closet Detection (Up to 15 Pieces)
- Create `src/services/ai/prompts/closetScan.v1.ts`
- Update `src/services/ai/geminiClient.ts` (`detectClosetPiecesFromPhoto`, `describeClothingPiecesFromText`)
- Add unit tests in `src/services/ai/__tests__/geminiClient.test.ts`

### Task 3: Unified 2-Step `UploadClothesModal` (Entry -> Checklist -> Studio Cards Review)
- Rewrite `src/components/wardrobe/UploadClothesModal.tsx` (Photo/Camera + Text entry, 15-piece limit note, Checklist preview before generating cards, Missing-a-piece text bar on both Checklist and Review, Redraw button, compact style chips with expandable "Edit tags", placeholder fallback on Cloudflare failure)
- Update `src/components/wardrobe/WardrobeScreen.tsx`, `src/App.tsx`, `src/i18n/translations.ts`
- Update `src/components/wardrobe/__tests__/WardrobeScreen.test.tsx`

### Task 4: 15-Second Onboarding Skip Shortcut
- Update `src/components/onboarding/ProfileSetupFlow.tsx` and `src/i18n/translations.ts`
- Update `src/components/onboarding/__tests__/ProfileSetupFlow.test.tsx`

### Task 5: Whole-Branch `pro` Review, Full Verification & Live Deploy
- Run fresh `pro` code review, fix any Critical/Important findings via TDD, run `npx vitest run` + `npm run build`, commit, and deploy to Firebase Hosting.
