# Plan: Port Tema 3 + Responsive Updates from `kalindo scan server ujicoba` to `kalindo scan server ujicoba surabaya`

## Objective
Bring the latest design work from the **ujicoba** project into the **surabaya** project:
- Add **Tema 3** (Warm Cream & Amber) everywhere Tema 1 & Tema 2 already exist.
- Apply the **responsive refinements** made to the main menu / dashboard and profile screens.
- Update **Tema 1** and **Tema 2** to their latest versions.
- **Design only** — do NOT change business logic, data flow, Supabase config, or feature behavior.

## Key Findings
- Surabaya is a parallel fork with **identical structure and business logic** (same version strings, same imports, same component layout).
- Surabaya currently supports only `tema_1` and `tema_2` (`LoginThemeVariant = 'tema_1' | 'tema_2'`).
- Ujicoba is a **superset**: adds `tema_3`, `isTema3`, `isCleanTheme`, `THEME_CATALOG_VERSION`, and responsive tweaks.
- Divergence is clean and localized (e.g. Dashboard: ujicoba adds `isTema3`/`isCleanTheme` right after `isTema2`; rest is superset).

## Approach: Surgical Merge (recommended)
For each file, port ONLY the theme/design additions from ujicoba into surabaya, preserving surabaya's business logic line-by-line. Do NOT wholesale-copy files.

## Files to Update (in dependency order)

### 1. `services/themeSyncService.ts`
- Change `LoginThemeVariant` to `'tema_1' | 'tema_2' | 'tema_3'`.
- Add `THEME_CATALOG_VERSION = 'v3'` export.
- Update all `=== 'tema_1' || === 'tema_2'` guards to include `'tema_3'` (in `getActiveLoginTheme`, `saveUserLoginTheme`, `syncUserLoginThemeFromCloud`).
- Preserve surabaya's `import { TABLES } from './dbTables'` and any surabaya-specific table usage.

### 2. `components/RoleSelector.tsx` (main menu / profile)
- Import `THEME_CATALOG_VERSION`.
- Add `THEME_CHOSEN_VERSION_KEY` + version-aware `showThemeModal` logic.
- Add Tema 3 option to `themeChoices` in `renderThemeModal`.
- Add `RENDER TEMA 3` block (Warm Cream & Orange Soft) before the Tema 2 block.
- Update Tema 1 & Tema 2 blocks to latest responsive versions.
- Preserve surabaya's role configs, permissions, and `onOpenGodMode` logic.

### 3. `components/Dashboard.tsx` (main dashboard)
- Add `isTema3` and `isCleanTheme` after `isTema2`.
- Add `renderTema3ScanRow`, `renderTema3Header`, and Tema 3 branches in: scan list grid, empty state, search bar, scan button, bottom bar, header area, stats cards.
- Update Tema 2 responsive classes to latest.
- Preserve all scan/business logic.

### 4. `components/LoginScreen.tsx`
- Add Tema 3 render block (full-bleed split, warm warehouse illustration).
- Update Tema 2 responsive classes.
- Preserve auth/PIN logic.

### 5. `components/AdminLogin.tsx`
- Add Tema 3 render block (warm admin illustration).
- Update Tema 2 responsive classes.
- Preserve admin auth logic.

### 6. `components/PinModal.tsx`
- Extend `tema_2` branch to `tema_2 || tema_3` with `isTema3` styling.
- Preserve PIN verification logic.

### 7. `components/NameSelectionModal.tsx`
- Extend `tema_2` branch to `tema_2 || tema_3` with `isTema3` styling.
- Preserve name-selection logic.

### 8. `components/SettingsModal.tsx`
- Extend theme branch to include `tema_3` (`isWarm`/`isNavy`).
- Add Tema 3 option card in theme picker.
- Update `PositionOption`, `SpeedOption`, `SoundOption` for Tema 3.
- Preserve settings persistence logic.

### 9. `components/RunningTextBanner.tsx`
- Add `isTema3` styling for banner bar, badge, icon, label, separator.
- Preserve running-text fetch logic.

### 10. `App.tsx` (if theme wiring differs)
- Verify theme propagation to all components; port any Tema 3 wiring.
- Preserve surabaya's routing/state.

## Verification
- Run `npx tsc --noEmit` (or `npm run build`) in the surabaya project to confirm no type errors.
- Manually confirm: Tema 1, Tema 2, Tema 3 all render on Login, Admin Login, Main Menu/Profile, Dashboard, and modals.
- Confirm responsive behavior on mobile + desktop for main menu and profile.
- Confirm no business logic changed (diff review of non-theme lines).

## Constraints
- Design/responsive only. No changes to Supabase config, env, data services, or feature flags.
- Keep surabaya's existing business logic intact.
