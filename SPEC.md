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
---

## V2 遊戲化升級規格（2026-12-23 新增）

> 目標：將原本的排位刷題進一步升級為「像《知識王》一樣有搶答張力、又能收集圖鑑與解鎖成就」的黑金電競英文對戰遊戲。所有 AI 協作者（Codex、Muse 等）請依此規格開發，避免各自發明不相容的資料結構或破壞既有題庫與手機版體驗。
> 注意：原本底部的 4 分頁架構保持清爽，不要另外拆出一套重複的練習模式；直接讓 **知識王 1v1 AI 對決** 成為「排位」主戰場，原本的「單字卡／錯題復仇」保留為賽前練功房。

### 1. 知識王 1v1 AI 搶答對決（排位主模式）
- **對戰結構**：
  - 每場預設 **7 題**（可於設定切 5 題快打版；最後一題為「決勝加倍題」，得分 ×2）。
  - 題目來源涵蓋單字、文法、聽力、同義替換、短文閱讀與單字文法專練，支援依牌位自適應或指定主題。
  - **計分規則（速度 × 準度）**：每題限時 15–20 秒，答對依剩餘秒數給分（基礎 100 分 + 速度加成最高 +100 分；連對 Streak 額外加分），答錯 0 分；最後一題分數 ×2。
  - **畫面張力**：
    - 上方顯示「玩家 vs AI 對手」對戰條（頭像、稱號、即時比分、連勝火焰）。
    - AI 在模擬思考時間到達後，即時顯示「對手已作答」徽章（不提前洩漏選項），製造知識王搶答壓迫感；雙方皆作答或倒數歸零後，同步揭曉雙方選項與得分跳動動畫。
- **分級 AI 對手池（依牌位自動配對，也可手動指定任一對手或 Boss；首題作答後鎖定題數與對手，990 模擬固定 7 題）**：
  - **鐵／銅級 AI**（例：`迷路小兵`、`咖啡還沒醒`）：反應慢（6–12 秒）、準確率 45%–58%。
  - **銀／金級 AI**（例：`多益通勤客`、`文法糾察隊`）：反應中等（4–8 秒）、準確率 62%–74%。
  - **白金／翡翠級 AI**（例：`外商簡報王`、`聽力狙擊手`）：反應快（3–6 秒）、準確率 76%–85%。
  - **鑽石／大師／王者 Boss**（例：`金色證書守門員`、`990 終極魔王`）：反應極快（2–4.5 秒）、準確率 88%–95%；擊敗指定 Boss 可掉落限定徽章或稱號。
- **賽後結算**：
  - 最後一題揭曉時依比分結算一次 LP，平手不增減。BO3 期間每場對決計一勝或一敗，平手重賽，晉級賽結束時依結果調整 LP。
  - 顯示勝敗判定（VICTORY / DEFEAT / DRAW）、總分對比、平均反應秒數、LP 增減（勝 +LP、敗 -LP、0 LP 保級護盾、滿 100 LP 進 BO3 晉級賽）、獲得代幣／寶箱與本場新解鎖的成就通知。

### 2. 收集圖鑑系統（Collection Vault）
- **三類可收集項目（全原創命名與 SVG 徽章，避免侵權商標）**：
  1. **稱號（Titles）**：顯示於玩家名稱下方與對戰條，例如「初出茅廬」「秒答快槍手」「BO3 翻盤王」「990 挑戰者」「深夜刷題鬼」。
  2. **主題徽章（Badges）**：分 4 種稀有度（普通 / 稀有 / 史詩 / 傳說），對應主題精通、連勝、Boss 首勝與節日／彩蛋。
  3. **頭像框（Avatar Frames）**：黑金、青能、翡翠、緋紅、星穹等可裝備外框，直接套用於主畫面與 1v1 對戰頭像。
- **取得方式**：
  - 1v1 勝場掉落「知識代幣（Coins）」或「寶箱（Chest）」，開箱帶 Framer Motion 動畫；部分限定項目只能透過成就或擊敗指定 AI Boss 解鎖。
  - 提供「圖鑑」視圖（整合在「戰績」頁的分頁內，不增加底部主導覽列數量），顯示收集進度百分比、已解鎖／未解鎖剪影、取得條件與一鍵裝備。

### 3. 成就系統（Achievements）
- **四大分類**：
  - **短期爽感**：首次 1v1 獲勝、單題 2 秒內秒答、單場 5 連對、最後一題加倍逆轉勝。
  - **中期累積**：連續打卡 7 天、清空錯題本、所有文法考點各作答至少 5 題且全數達標 80%、累計答對 500 題。
  - **排位與 Boss**：晉級金牌／白金／鑽石、BO3 先敗再連勝兩場、擊敗各階級 AI Boss。
  - **隱藏彩蛋**：午夜 00:00–03:00 完成一場對戰（「深夜刷題黨」）、以 10 分以內險勝 AI（「極限壓線王」）、0 失誤完封對手（「完美零封」）。
- **即時回饋**：達成瞬間在畫面頂部滑出黑金成就 Toast 通知（含音效），並在成就牆紀錄解鎖日期與領取獎勵按鈕。

### 4. 玩家戰績名片（Showcase Card）
- 「對戰」大廳頂部的名片可改名，並顯示目前牌位徽章、已裝備的頭像框與稱號、精選 3 枚展示徽章、勝率／平均秒數／圖鑑完成度，版面適合直接手機截圖或一鍵匯出分享圖。

### 5. 資料相容與工程約束（給所有 AI 協作者）
- **存檔向後相容**：繼續使用 `localStorage`（key `matcha_lol_english_web_v1`），新增欄位（`duelStats`、`coins`、`inventory`、`equipped`、`achievements`）皆採 optional + default merge，絕不破壞舊版存檔。
- **題庫基準**：業主已核准 Muse 擴充的 6,574 筆題庫，`src/data/` 下的資料維持原格式（單字 3,831、文法 660、Part 2 聽力 354、同義替換 459、Part 3/4 聽力 386、Part 7 閱讀 316、單字文法專練 568），任何改動提交前須通過 `npx tsc --noEmit`、`npm run lint`、`npm run build` 與 `node scripts/audit-bank.mjs`。
- **原創視覺與商用安全**：維持黑金電競質感與手機 390×844 無橫向溢位，但新設計的 Boss 名稱、徽章、稱號與文案皆採原創設計，不使用 Riot / LOL 受保護商標字樣。
