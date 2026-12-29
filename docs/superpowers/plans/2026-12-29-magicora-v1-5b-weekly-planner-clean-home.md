# MAGiCORA v1.5B Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver MAGiCORA v1.5B: replace the Try-On bottom-nav tab with the flexible **Week** outfit schedule (with user-chosen week start day and up to 3 occasion slots per day), open Magic Mirror as a focused overlay view from any "Try This Look" action, declutter the Home screen with Today's Planned Outfit, move Saved Looks into Profile, and clean up v1.5A deferred minors.

**Architecture:** Store each day's planned outfit slots cleanly under `users/{userId}/weekSchedule/{dayKey}` (validated by `firestore-rules-author`), expose weekly schedule state through `WardrobeContext`, replace the `tryon` bottom-nav tab with `week`, render `TryOnScreen` as a focused back-navigable view in `App.tsx`, and consolidate Saved Looks inside `ProfileScreen`.

**Tech Stack:** React 19, TypeScript, Vite 6, Tailwind CSS 4, Firebase Firestore + Hosting (Spark), Vitest + Testing Library.

**Spec:** [docs/superpowers/specs/2026-12-29-magicora-v1-5b-weekly-planner-clean-home-design.md](../../specs/2026-12-29-magicora-v1-5b-weekly-planner-clean-home-design.md)

## Global Constraints

- Free-tier stack only (Firebase Spark + Firestore).
- Mobile-first (`360 x 800`), bilingual English (LTR) + Arabic (RTL), 44px minimum touch targets.
- Backwards-compatible Firestore profiles and items (`weekStartDay` optional, defaults to `'sat'`).
- Any `firestore.rules` edits MUST be delegated to `firestore-rules-author`.
- Simple B2 English, zero em dashes in docs/comments/commits.

## Review Focus

1. **Deleted wardrobe items still referenced by a planned week slot:** WeekPlannerScreen and HomeScreen Today's Look must filter out deleted `itemIds` cleanly and never crash or disable removing the slot if all its pieces were deleted. (Pinned in Task 2 & Task 4.)
2. **Changing `weekStartDay` preserves every saved day's plans:** Switching from Saturday-start to Monday-start only reorders the 7 day keys (`sat`..`fri`) in the UI without wiping any saved day slots. (Pinned in Task 1 & Task 2.)
3. **Multiple slots on the same day (Work + Gym) stay bounded to 3:** Adding a 4th slot is cleanly prevented in both UI and Firestore rules, and deleting one slot keeps the others intact. (Pinned in Task 1 & Task 2.)
4. **Magic Mirror Back button returns to the exact originating tab:** Launching "Try This Look" from `stylist`, `week`, `home`, or `profile` and tapping Back returns to that same tab without losing tab state. (Pinned in Task 3.)
5. **Removing dead legacy files breaks zero imports or tests:** Retiring `SettingsModal`, `ImageCropModal`, and `studioBackdropService` must leave `tsc -b`, `vite build`, and all Vitest suites 100% green. (Pinned in Task 5.)

---

### Task 1: Weekly Schedule Types, Helpers, Repositories & Firestore Rules

**Files:**
- Modify: `src/types/domain.ts`
- Create: `src/utils/weekSchedule.ts`
- Create: `src/utils/__tests__/weekSchedule.test.ts`
- Modify: `src/services/data/repository.ts`
- Modify: `src/services/data/firebaseRepository.ts`
- Modify: `src/services/data/localDemoRepository.ts`
- Modify: `src/context/WardrobeContext.tsx`
- Modify: `firestore.rules` (delegated to `firestore-rules-author`)

**Interfaces:**
- Produces in `src/types/domain.ts`:
  - `export type WeekDayKey = 'sat' | 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri';`
  - `export const WEEK_DAY_KEYS: readonly WeekDayKey[]`
  - `export type TabId = 'home' | 'wardrobe' | 'stylist' | 'week' | 'profile';`
  - `export interface PlannedOutfitSlot { id: string; outfitName: string; itemIds: string[]; outfitId?: string; occasion?: string; }`
  - `export interface DayScheduleRecord { dayKey: WeekDayKey; slots: PlannedOutfitSlot[]; updatedAt: number; }`
  - `UserPreferences.weekStartDay?: WeekDayKey`
- Produces in `src/utils/weekSchedule.ts`:
  - `getOrderedWeekDays(startDay?: WeekDayKey): WeekDayKey[]`
  - `getTodayWeekDayKey(date?: Date): WeekDayKey`
  - `OCCASION_PRESETS: readonly string[]` (`work`, `university`, `gym`, `going-out`, `casual`)

- [ ] **Step 1:** Write failing tests in `src/utils/__tests__/weekSchedule.test.ts` testing `getOrderedWeekDays` for `'sat'`, `'sun'`, `'mon'`, and `getTodayWeekDayKey` across JS `getDay()` 0..6.
- [ ] **Step 2:** Verify RED (`npx vitest run src/utils/__tests__/weekSchedule.test.ts`).
- [ ] **Step 3:** Implement `weekSchedule.ts`, update `domain.ts`, `repository.ts`, `firebaseRepository.ts`, `localDemoRepository.ts`, and `WardrobeContext.tsx` (`weekSchedule`, `saveDaySchedule`, `clearWeekSchedule`).
- [ ] **Step 4:** Delegate `firestore.rules` update to `firestore-rules-author` (add optional `weekStartDay` enum on `isValidUserPreferences` and add `users/{userId}/weekSchedule/{dayKey}` schema rules).
- [ ] **Step 5:** Verify GREEN and commit.

---

### Task 2: Weekly Outfit Planner Screen (`Week` Tab) & Plan-Day Picker Modal

**Files:**
- Create: `src/components/week/WeekPlannerScreen.tsx`
- Create: `src/components/week/PlanDayModal.tsx`
- Create: `src/components/week/__tests__/WeekPlannerScreen.test.tsx`
- Modify: `src/i18n/translations.ts`

**Interfaces:**
- Consumes from Task 1: `WeekDayKey`, `DayScheduleRecord`, `PlannedOutfitSlot`, `getOrderedWeekDays`, `getTodayWeekDayKey`.
- Produces in `src/components/week/WeekPlannerScreen.tsx`:
  - `WeekPlannerScreen({ items, outfits, weekSchedule, weekStartDay, onChangeWeekStartDay, onSaveDaySchedule, onClearWeek, onTryOnOutfit })`

- [ ] **Step 1:** Write failing tests in `WeekPlannerScreen.test.tsx` covering:
  - Changing week start day (e.g. Saturday -> Monday) reorders the 7 day cards cleanly while preserving saved plans.
  - Planning a day from Saved Outfits with an occasion tag (e.g. `Work`) AND adding a second slot directly from Closet pieces (e.g. `Gym`), up to max 3 slots per day.
  - Removing a single slot, handling a slot whose item was deleted from closet without crashing, and tapping **Try This Look** on a planned slot.
- [ ] **Step 2:** Verify RED (`npx vitest run src/components/week/__tests__/WeekPlannerScreen.test.tsx`).
- [ ] **Step 3:** Implement `WeekPlannerScreen.tsx`, `PlanDayModal.tsx`, and EN/AR translations in `translations.ts`.
- [ ] **Step 4:** Verify GREEN and commit.

---

### Task 3: 5-Tab Nav (`Week` Replaces `Try-On`) & Focused Magic Mirror View

**Files:**
- Modify: `src/components/layout/BottomNav.tsx`
- Modify: `src/components/layout/__tests__/AppShell.test.tsx`
- Modify: `src/components/tryon/TryOnScreen.tsx`
- Modify: `src/components/tryon/__tests__/TryOnScreen.test.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Produces in `src/components/tryon/TryOnScreen.tsx`:
  - Adds optional `onBack?: () => void` prop rendering a clear Back button at the top of Magic Mirror, and removes the Saved Looks gallery from `TryOnScreen` (moved to Profile in Task 4).
- Updates `App.tsx`:
  - Manages `tryOnOpen` + `tryOnReturnTab` state so tapping "Try This Look" from any tab opens Magic Mirror cleanly and tapping Back returns to `tryOnReturnTab`.

- [ ] **Step 1:** Write failing tests in `AppShell.test.tsx` (nav shows `Home | Wardrobe | Style Me | Week | Profile`, zero `Try-On` tab) and `TryOnScreen.test.tsx` (`onBack` button triggers return callback; Saved Looks gallery no longer duplicated here).
- [ ] **Step 2:** Verify RED.
- [ ] **Step 3:** Update `BottomNav.tsx`, `TryOnScreen.tsx`, and `App.tsx`.
- [ ] **Step 4:** Verify GREEN and commit.

---

### Task 4: Decluttered Home Screen (Today's Look) & Saved Looks in Profile

**Files:**
- Modify: `src/components/home/HomeScreen.tsx`
- Create: `src/components/home/__tests__/HomeScreen.test.tsx`
- Modify: `src/components/profile/ProfileScreen.tsx`
- Modify: `src/components/profile/__tests__/ProfileScreen.test.tsx`

**Interfaces:**
- Consumes from Task 1: `weekSchedule` from `useWardrobe()`, `getTodayWeekDayKey`.
- Updates `HomeScreen.tsx`:
  - First-name greeting + **Today's Planned Look** card (or `"Plan Today's Look"` CTA -> `week` tab) + slim 3-stat strip + single **"How do you want to feel today?"** Magic Mood row + Favorite Outfits / Recent Looks. Removes duplicate burgundy Next Step banner and duplicate 2x2 Quick Actions grid.
- Updates `ProfileScreen.tsx`:
  - Renders the **My Saved Try-On Looks** gallery (Favorite, MAGiCORA watermark download, Delete) cleanly alongside Saved Outfits.

- [ ] **Step 1:** Write failing tests in `HomeScreen.test.tsx` (shows First Name only, Today's Planned Look when scheduled or Plan Today CTA when empty, zero duplicate Next Step banner / 2x2 grid) and `ProfileScreen.test.tsx` (renders Saved Try-On Looks gallery with Favorite, Download, Delete).
- [ ] **Step 2:** Verify RED.
- [ ] **Step 3:** Update `HomeScreen.tsx` and `ProfileScreen.tsx`.
- [ ] **Step 4:** Verify GREEN and commit.

---

### Task 5: v1.5A Housekeeping Cleanup, Whole-Branch `pro` Review & Live Deploy

**Files:**
- Modify: `src/i18n/translations.ts` (fix remaining 4 stale `"Stylist"` / `"clothing images"` strings)
- Modify: `src/components/tryon/TryOnResultCard.tsx` (clean `Before` framing for 1:1 face selfies)
- Modify: `src/services/ai/studioCatalogService.ts` (remove hardcoded `"leather"` on canvas/fabric shoes & bags)
- Remove dead unused files (after confirming zero imports and owner approval for file removal): `SettingsModal.tsx`, `SettingsModal.test.tsx`, `ImageCropModal.tsx`, `ImageCropModal.test.tsx`, `studioBackdropService.ts`, `studioBackdropService.test.ts`

- [ ] **Step 1:** Apply housekeeping fixes + verify tests.
- [ ] **Step 2:** Dispatch fresh `pro` whole-branch code reviewer on the entire v1.5B diff.
- [ ] **Step 3:** Fix any Critical/Important findings via RED -> GREEN TDD.
- [ ] **Step 4:** Run full `npx vitest run` + `npm run build` and deploy `firestore:rules,hosting` to `magicora-9b6a2`.
