# Tema 1 Login — Mobile Design (implemented)

## Source of truth
Implemented from [`public/prompt-login-kalindo-scan.md`](public/prompt-login-kalindo-scan.md), mobile frame 390 × 844.

> Note: `public/Login versi rak@2x.png` is a *stale* mockup — it shows the earlier scanner-panel / barcode concept (light `#F3F6FD` page, navy panel, yellow brackets). The markdown prompt was revised to the blue-gradient design and is the newer artifact, so the markdown won.

## Scope
| Region | Lines | Action |
|---|---|---|
| Tema 1 mobile (`lg:hidden`) | 944–1101 in [`components/LoginScreen.tsx`](components/LoginScreen.tsx:944) | Rewritten to spec |
| Tema 1 desktop (`hidden lg:flex`) | 1103+ | Untouched |
| PIN modal, toast, handlers | after desktop block | Untouched |
| Tema 2 / Tema 3 blocks | after that | Untouched |
| Fonts | [`index.html`](index.html:30) | No change needed — Inter already loaded + `body` default |

## Tokens from the spec
| Element | Value |
|---|---|
| Background | `linear-gradient(to bottom, #1553DA 0%, #1540A8 45%, #050F2E 100%)` |
| Font | Inter (inline `fontFamily` on the container, matches `index.css` body) |
| Decorations | stroke `#C4DAFF`, group `opacity 0.11`, arcs `0.85` / `0.6` |
| Monitor tile | 60 × 60, radius 18px, `bg-white/15`, `border-white/25`, icon 30px |
| Title | 32px / 800, `Scan` in `#C4DAFF` |
| Subtitle | 15px / 600, `text-white/90` |
| Card | `#F5F7FB`, radius 28px, `max-w-[400px]`, padding `24px 28px` |
| Card heading | 21px / 700 / `#101828` |
| Card sub | 14px / `#5A6478` |
| Google button | 54px, `rounded-full`, `#1765D6`, 32px white logo disc |
| Divider | `SECURE SYSTEM`, 12px / 700 tracking `.08em` / `#8A93A6` |
| Admin button | 50px, `rounded-full`, white, border `#D6DBE6`, `Shield` 19px |
| Agreement | 13px / `#7A849B`, English (per spec) |
| Footer | 13px / 500, `text-white/60` |

## Implementation notes

**Vertical rhythm.** The card wrapper is `my-auto` inside a `flex flex-col` container. `my-auto` collapses to 0 when the content exceeds the viewport, so on short screens the page simply scrolls instead of clipping the top — and on tall screens the card settles optically centred in the space left between the title block and the footer. No `h-full` or fixed heights, which is what made previous attempts fragile.

**Decorations are one SVG, not a stack of images.** A single `aria-hidden` SVG at `viewBox="0 0 390 844"` with `preserveAspectRatio="xMidYMid slice"` holds all five structures (right-top cube, mid-left cube, three box stacks) plus the two dashed arcs. All strokes share one `#C4DAFF` at group `opacity 0.11`; only the two arcs override to `0.85` and `0.6` so they read as faint horizon lines rather than solid boxes. Pure vector: no image request, no layout cost, scales to any phone width.

**Inter is inherited, not re-downloaded.** `index.css` already sets `body { font-family: 'Inter', ... }` and `index.html` already links Inter 300–700 with `display=swap`. The container declares `fontFamily` explicitly only so the branch is self-documenting if the global font ever changes. The Barlow links added for the abandoned scanner concept were removed from `index.html` since nothing references them.

**Loading state lives inside the logo disc.** On `loading` the Google logo is swapped for `Loader2` in the same 32px white circle, so the button never reflows mid-request. `aria-busy` is set on the button and the label changes to "Memeriksa akun…".

**Error block** is `role="alert"` + `aria-live="polite"`, sits between the card heading and the primary button, and has a labelled dismiss (`aria-label="Tutup pesan kesalahan"`) rather than an unlabelled ✕. Background uses `bg-[#D93025]/[0.08]` — arbitrary opacity, since `/8` is not on Tailwind's scale and would silently emit nothing.

**Only real values.** The footer renders `new Date().getFullYear()`, not a hardcoded year. No fake region IDs, no invented data — the region chip from earlier iterations was dropped entirely because the spec has no slot for it.

**Accessibility.** Both buttons keep 50–54px tap targets (above the 44px floor), `focus-visible` rings at 3px with 2px offset, `disabled:` styles, and `active:scale-[0.99]` for press feedback. The decoration SVG is `aria-hidden` and `pointer-events-none`.

## Verification
- `npx tsc --noEmit -p tsconfig.json` filtered to `LoginScreen`: **zero errors**
  (use the root config — `tsconfig.app.json` points at a non-existent `src/`)
- Handlers still wired: `handleGoogleClick`, `handleAdminClick`, `loading`, `error`/`setError`, `GoogleLogo`, `Loader2`, `AlertCircle`, `X`, `Shield`, `Monitor`
- Pre-existing repo errors in unrelated files are unchanged by this work

## Not done
Desktop stays as it was — the standing instruction from the start of this task was mobile only, and the desktop branch is still the original split-screen treatment. The spec's closing line ("Di desktop, kartu tetap di tengah dengan lebar maksimal 400px") is satisfied incidentally by the card's `max-w-[400px]`, but that applies to the mobile branch at tablet widths, not to the `lg:` layout.
