# SPEC: Matcha 英文排位訓練機 — Hextech Black & Gold Esports Standalone PWA

## Goal
Build a **commercial-grade, visually stunning standalone Web App (PWA)** for Matcha's **LOL Ranked Adaptive English Trainer** in **黑金電競 LOL 風 (Hextech Black & Gold Esports)**.
It must feel like a **real Riot / League of Legends client × modern mobile esports trainer** — NOT a generic dark Tailwind template or flat form list.

## Tech Stack (Already Installed)
- React 19 + TypeScript + Vite (`base: "./"` in `vite.config.ts` so `dist/` deploys cleanly to either GitHub Pages `/repo/` or Netlify `/`)
- Tailwind CSS v4 (`@tailwindcss/vite` plugin in `vite.config.ts`, `@import "tailwindcss";` in `src/index.css`)
- `framer-motion` (spring physics, tab transitions, 3D card flip, LP bar spring, rank-up celebration overlay, tactile `whileTap`)
- `lucide-react` (crisp esports/UI icons)
- Google Fonts in `index.html`: `Cinzel`, `Rajdhani`, `Noto Sans TC`, `Inter`, `JetBrains Mono`
- PWA ready: `public/manifest.webmanifest`, `public/icon.svg`, `apple-mobile-web-app-capable`, `theme-color="#050912"`

## Visual Direction — 黑金電競 LOL 風 (Hextech Black & Gold Esports)
- **Surfaces**:
  - Base: `#050912` with subtle radial Hextech obsidian/navy vignette & faint geometric hex-grid texture
  - Layered metallic/glass cards: `#0A1428` / `#0E1A30`, elevated panels `#13233E`
  - Hextech Gold accents: `#C89B3C` primary gold, `#F0E6D2` warm ivory highlight text, `#A09B8C` muted silver-parchment secondary text, `#785A28` bronze-gold hairline borders (`1px solid rgba(200, 155, 60, 0.28)`)
  - Hextech Energy Cyan: `#0AC8B9` / `#0397AB` for active focus, adaptive radar glow, combo energy, and interactive highlights
  - Semantic feedback: Emerald `#10B981` (Victory / Correct), Crimson `#EF4444` (Defeat / Wrong), Amber `#F59E0B` (Streak / Promo)
- **Signature Visual Details**:
  - Animated Hextech radial ambient glow behind the current LoL Rank Crest (color-matched to the tier!)
  - Chamfered / beveled Hextech gold corner brackets / hairline frames on hero rank cards and question cards
  - **Detailed Multi-Layered Metallic SVG Rank Crests** (`src/components/RankCrest.tsx`) for all 10 tiers (Iron, Bronze, Silver, Gold, Platinum, Emerald, Diamond, Master, Grandmaster, Challenger) with metallic gradients, highlights, wings/gems/crowns — looking worthy of a real LoL ranked showcase!
  - Crisp glassmorphism fixed bottom tab bar (`backdrop-blur-xl`, `safe-area-inset-bottom`) with active gold/cyan Hextech indicator glow
  - Optional Web Audio API synth SFX (`src/engine/sound.ts`): crisp Correct ping, Wrong low thud, Combo chime, Rank-Up / Placement Reveal fanfare, with a mute toggle button in the top bar (default ON, safely unlocked on first user gesture).
- **Mobile-First iPhone Ergonomics (CRITICAL)**:
  - Natural document scrolling: `min-h-[100dvh]` on root, **NEVER** `overflow-hidden` or `h-screen` trapping scroll on `html`, `body`, or main containers!
  - Generous bottom padding (`pb-28`) above the fixed 4-tab bottom nav bar (`排位`, `定級`, `單字卡`, `戰績`).
  - Zero horizontal overflow at `375px`–`430px` viewport widths (`overflow-x: clip` only if needed, never breaking sticky/scroll).
  - Comfortable `48px+` touch targets for all answer options, nav buttons, audio buttons, and action controls.
  - Compact, scannable layout: don't dump walls of text or cluttered multi-row forms above the fold! Put the Rank Hero / active question front-and-center, and tuck secondary filters (difficulty lock, mode, topic) into a sleek collapsible Hextech filter drawer/bar or compact pill row so the player immediately sees the esports identity and can start playing within 1 tap.

## Functional Requirements (All UI in Traditional Chinese 繁體中文)
### Data Source
- Extract and reuse **ALL 168 graded vocabulary/phrase items** (`WORD_GROUPS`) and **ALL 44 dedicated grammar/collocation items** (`GRAMMAR_ROWS`) from `.reference-canvas.tsx` in this project directory!
- Do NOT truncate or drop any of the 168 items or 44 grammar items. Organize cleanly into modular TypeScript files:
  - `src/types/index.ts`
  - `src/data/wordBank.ts` (all 168 vocab items + 44 grammar rows)
  - `src/engine/rankSystem.ts` (10 tiers, IV–I divisions, LP 0–100, hidden MMR 400–2800, 0 LP demotion shield, CEFR & TOEIC estimator)
  - `src/engine/adaptiveEngine.ts` (Elo/MMR adaptive question picker, 10-question staircase placement probe, 4-axis skill radar calculation: 字彙 / 文法 / 職場技術 / 情境搭配)
  - `src/engine/srsEngine.ts` (SM-2 spaced repetition algorithm)
  - `src/engine/storage.ts` (100% automatic native `localStorage` persistence under key `matcha_lol_english_web_v1`, compact Save Code export/import, two-step reset)
  - `src/engine/speech.ts` (Web Speech API US/UK normal & 0.72x slow pronunciation)
  - `src/engine/sound.ts` (Web Audio API Hextech synth SFX with mute toggle)
  - `src/components/RankCrest.tsx` (10-tier multi-layered metallic SVG crests)
  - `src/components/SkillRadar.tsx` (4-axis Hextech SVG radar chart)
  - `src/components/RankUpOverlay.tsx` (Dramatic Framer Motion rank-up / promotion celebration modal)
  - `src/views/RankedView.tsx` (`排位`)
  - `src/views/PlacementView.tsx` (`定級`)
  - `src/views/CardsView.tsx` (`單字卡`)
  - `src/views/ProfileView.tsx` (`戰績`)

### 5 Core Features
1. **10-Tier LoL Ranked System**:
   - 鐵牌 Iron → 銅牌 Bronze → 銀牌 Silver → 金牌 Gold → 白金 Platinum → 翡翠 Emerald → 鑽石 Diamond (each with IV–I divisions) → 大師 Master → 宗師 Grandmaster → 王者 Challenger.
   - LP (0–100), hidden MMR (400–2800), 0 LP demotion shield, streak bonus LP, promotion/rank-up celebration overlay.
2. **10-Question Adaptive Placement Matches (`定級`)**:
   - Live staircase/Elo difficulty probe showing current probed tier (e.g. `探測難度：金牌 II · B2`), progress bar (1/10 → 10/10), and instant answer feedback.
   - Ends with a dramatic **Placement Reveal Screen**: animated Rank Crest reveal, assigned Rank + Division + LP, CEFR level, estimated TOEIC range, 4-axis SVG radar chart (`字彙` / `文法` / `職場技術` / `情境搭配`), and 1-tap button to start climbing (`開始排位爬分`). Retakable anytime.
3. **Ranked Climb Practice (`排位`)**:
   - Top compact Rank Strip (Rank Crest mini + Tier/Division + spring LP bar + streak flame + sound mute toggle).
   - Collapsible / sleek match-queue filter bar: Auto-Adaptive MMR mode + Manual Difficulty Lock (`鐵銅` / `銀金` / `白金翡翠` / `鑽石王者`) + Topic Filter + 6 modes (`綜合排位`, `英翻中`, `中翻英`, `情境填空`, `文法搭配`, `🔥 錯題復仇`).
   - Crisp Hextech Question Card with US/UK normal & slow audio buttons, Star/Bookmark button, and 4 tactile answer buttons (A/B/C/D).
   - Slide-up Hextech Feedback Panel after answering: LP delta badge (`+22 LP` / `-12 LP` / `🛡️ 掉段保護`), IPA, example sentence with audio, usage tip, and big `下一題` button.
4. **SM-2 Spaced Repetition Flashcards & 168-Item Vault (`單字卡`)**:
   - Two clean sub-tabs: `SRS 單字卡` & `168 題庫總覽`.
   - Smooth 3D flip card (`rotateY(180deg)` with `backface-visibility: hidden`) + audio controls + 4-step SM-2 grading (`忘記` / `模糊` / `認識` / `秒答`) showing next review interval.
   - Searchable & filterable 168-item vault (by search keyword, tier, topic, mastery/starred).
5. **Ranked Profile & Analytics (`戰績`)**:
   - Grand Hextech Rank Crest showcase with tier ambient glow, LP progress bar, hidden MMR & estimated TOEIC/CEFR.
   - Key stat tiles: Win Rate, Daily Goal progress ring (configurable 10/15/20/30), Current Streak, Mastered count.
   - 4-axis Skill Radar + Tier & Topic accuracy bars + Mistake Notebook (with 1-tap jump to `🔥 錯題復仇`) + Recent Match History.
   - Native `localStorage` (`matcha_lol_english_web_v1`) auto-save status indicator + Compact Save Code export/import (copy/paste for cross-device backup) + Two-step Reset confirmation.

## Acceptance Criteria
1. `npx tsc --noEmit` passes with ZERO errors.
2. `npm run build` succeeds cleanly with ZERO errors and outputs `dist/` using `base: "./"`.
3. All 168 vocab items and 44 grammar rows are preserved intact in `src/data/wordBank.ts`.
4. Mobile viewport (`390×844`) has natural vertical scrolling, zero horizontal overflow, zero console errors, and `localStorage` persists state across reloads.
