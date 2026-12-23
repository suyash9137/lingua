# Lingua — Design System

## 1. Visual Direction
Minimal, warm, calm, and dignified consumer product tailored for older adults in India.
- Light theme is default. High-contrast mode is one toggle away.
- Restrained palette, generous whitespace, crisp borders over heavy shadows, zero decorative clutter, zero emojis, zero generic dashboard cards or neon gradients.
- Every primary action reads clearly at arm's length on a smartphone or tablet.

## 2. Colour Tokens (CSS Custom Properties)

| Token | Default (RGB) | Hex Approx | High Contrast (`.hc`) | Usage |
| --- | --- | --- | --- | --- |
| `--paper` | `247 245 240` | `#F7F5F0` | `255 255 255` | Warm alabaster page canvas |
| `--surface` | `255 255 255` | `#FFFFFF` | `255 255 255` | Cards, panels, inputs, nav |
| `--surface-subtle` | `239 236 229` | `#EFECE5` | `242 242 242` | Secondary wells, chips, speaker B tint |
| `--ink` | `22 38 44` | `#16262C` | `0 0 0` | Primary body and heading text (>14:1 on white) |
| `--ink-muted` | `78 96 102` | `#4E6066` | `30 30 30` | Secondary labels, timestamps (>=6.2:1 on white) |
| `--line` | `216 212 203` | `#D8D4CB` | `0 0 0` | Hairline borders and dividers |
| `--brand` | `15 92 99` | `#0F5C63` | `0 48 64` | Primary action, active nav, Speaker A accent (>7.3:1 with white text) |
| `--brand-soft` | `226 239 240` | `#E2EFF0` | `220 235 240` | Selected chip tint, subtle active background |
| `--sun` | `242 178 44` | `#F2B22C` | `255 204 0` | Central microphone button, focus ring, Speaker B accent (paired strictly with `#16262C`/`#000000` text for >9:1 contrast) |
| `--danger` | `164 42 42` | `#A42A2A` | `135 0 0` | Destructive actions, errors (paired with soft tint `#FBECEC`) |
| `--ok` | `34 102 68` | `#226644` | `0 85 34` | Saved/copied/configured status (paired with soft tint `#E8F3EC`) |
| `--warn` | `138 84 0` | `#8A5400` | `102 60 0` | Honest caveat notices (paired with soft tint `#FCF3E1`) |

## 3. Typography
- **Display / Headings:** `'Anek Latin', 'Noto Sans', system-ui, sans-serif` (weights 600, 700; tight tracking `-0.02em`).
- **Body / UI & Indian Scripts:** `'Noto Sans'` paired with Noto Sans script families (`Devanagari`, `Bengali`, `Gujarati`, `Gurmukhi`, `Tamil`, `Telugu`, `Kannada`, `Malayalam`, `Oriya`) and system fallbacks.
- **Scale:** Base `html` font-size defaults to `100%` (16 px) and scales up to `150%` via Settings. Body prose sits at `1.125rem` (18 px) with `line-height: 1.55`. Spoken/translated output renders at `1.5rem`-`1.875rem` (24-30 px) with `dir="auto"` and generous line height (`1.45`) so Indic vowel marks (`matras`) never clip.
- **Numerals:** `font-variant-numeric: tabular-nums` for sliders, timers, and counters.

## 4. Spacing, Shape & Elevation
- **Grid & Rhythm:** 4 px base unit; section gaps `16 px`-`24 px`; generous container padding `20 px`-`32 px`.
- **Reading Width:** Mobile single column up to `640 px`; desktop comfortable container up to `1040 px` with two-column layouts where natural (e.g., Translator output panels or Conversation speaker panes).
- **Border Radius:** Controls/inputs `12 px`, panels/cards `18 px`, microphone orb `9999 px` (circular button only), status badges `9999 px`.
- **Elevation:** Flat-first. Use `1.5 px` (or `2 px` in `.hc`) crisp borders (`--line`). Reserve a soft ambient shadow (`0 8px 24px rgba(22,38,44,0.06)`) strictly for the microphone orb and floating dialogs.

## 5. Core Reusable Components
1. `AppShell` — Sticky subtle header with Lingua mark and active destination indicator; responsive navigation (4-item fixed bottom bar on mobile `< lg`, left vertical rail on desktop `>= lg`).
2. `Button` — Variants: `primary`, `secondary`, `ghost`, `danger`; min height `56 px` (`min-h-14`), clear icon+label pairing, `:active` scale `0.97`.
3. `MicButton` — Large circular control (`168 px` main, `112 px` compact conversation), warm `--sun` fill with dark ink icon, subtle concentric listening pulse respecting `prefers-reduced-motion`, unmistakable idle/listening/processing labels.
4. `TranscriptPanel` — Displays original or translated text in large type with language/detection badge, capability caveat note, `Read aloud` / `Pause` / `Resume` / `Repeat` / `Stop` controls, and `Copy` with feedback state.
5. `AudioControls` — Unified playback bar supporting Play/Repeat, Pause/Resume, Stop, and honest voice-availability feedback.
6. `NoticeBanner` — Semantic `info`, `warning`, `error`, `success` callout with `role="status"` or `role="alert"` and crisp icon.
7. `ToggleSwitch` — Large accessible switch (`56 x 34 px` track, `28 px` thumb) backed by native checkbox semantics for keyboard/screen-reader support.
8. `RangeSlider` — Tall touch-friendly slider (`44 px` target) with live tabular readout and `-` / `+` stepper buttons for users who find dragging difficult.
9. `LanguageCard` — Searchable row showing native script (`lang` attribute), English name, script/tier tag, and honest compact capability pills (`STT`, `Translate`, `TTS`).
10. `ConfirmAction` — Inline two-step confirmation for destructive deletes (avoids jarring native browser `confirm()` alerts).
11. `OnboardingModal` — Calm first-visit dialog letting users pick their preferred reading language and confirm privacy basics in one step.

## 6. Motion & Interaction States
- **Easing:** `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`; durations `150ms`-`240ms`.
- **Properties:** Animate exclusively `transform` and `opacity`. Never use `transition: all`.
- **Press Feedback:** Tactile `scale(0.97)` on interactive buttons and switches.
- **Hover Gating:** Hover shifts apply strictly inside `@media (hover: hover) and (pointer: fine)`.
- **Reduced Motion:** Disable pulsing rings and positional transitions when `prefers-reduced-motion: reduce`.
- **Focus Visibility:** Crisp `4 px` `--sun` outline (`outline-offset: 2px`) across all interactive elements (`3 px` `#000000` outer halo in high contrast where needed).
