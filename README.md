# Matcha 英文排位訓練機 (Matcha LOL English Trainer)

黑金電競 LOL 風格的英文／多益練習 PWA：自適應排位、十題定級、間隔複習卡片、戰績統計。純前端，進度存在瀏覽器 localStorage（key: `matcha_lol_english_web_v1`），沒有後端。

- **Live (GitHub Pages):** https://matcha66ouo.github.io/matcha-lol-english-web/
- **Repo:** https://github.com/Matcha66OuO/matcha-lol-english-web
- 介面語言：繁體中文（zh-Hant-TW）

## 開發

```bash
npm ci            # 安裝依賴（Node 20+）
npm run dev       # 本機開發伺服器
npm run build     # tsc -b && vite build → dist/
npm run preview   # 預覽 dist/
npm run lint      # oxlint
node scripts/audit-bank.mjs   # 題庫檢查：重複、缺欄位、簡體字、各類題數下限
```

改完請至少跑 `npm run build`、`npm run lint`、`node scripts/audit-bank.mjs`，三個都要通過。

## 技術

- React 19 + TypeScript + Vite，`base: './'`（相對路徑，可部署在 GitHub Pages 子路徑 `/matcha-lol-english-web/`）
- Tailwind CSS v4、Framer Motion、lucide-react
- PWA：`public/manifest.webmanifest` + `src/offline-worker.js`（build 時由 `vite.config.ts` 產生 `sw.js`，只在 production 註冊）

## 目錄

```
index.html                 入口與 PWA meta
SPEC.md                    原始設計規格（風格、功能需求）
scripts/audit-bank.mjs     題庫稽核腳本
public/                    manifest、圖示
src/main.tsx               React 掛載、註冊 service worker
src/App.tsx                分頁切換與整體狀態
src/views/RankedView.tsx   排位對戰
src/views/PlacementView.tsx 定級測驗
src/views/CardsView.tsx    卡片複習、題庫搜尋
src/views/ProfileView.tsx  戰績／段位
src/components/            UI 元件、段位徽章、結算彈窗、備份對話框
src/engine/adaptiveEngine.ts  出題與排位計分
src/engine/rankSystem.ts      段位計算
src/engine/srsEngine.ts       間隔複習
src/engine/storage.ts         localStorage 進度讀寫（改資料格式要注意相容舊進度）
src/engine/speech.ts, sound.ts 發音與音效
src/data/toeicVocab.json      單字 3,529 題：[word, 音標, 詞性, 中文, CEFR, 主題, 來源]
src/data/toeicGrammar.json    Part 5/6 文法 440 題（物件陣列：id, term, prompt, answer, distractors, note, cefr, cat, topic, part）
src/data/toeicPart2.json      Part 2 聽力應答 172 題（id, question, questionZh, answer, distractors, note, cefr, trap, topic）
src/data/toeicParaphrase.json Part 7 同義替換 230 題（id, term, prompt, answer, distractors, note, cefr, topic）
src/data/legacyWordBank.ts    舊題庫（保留給已存進度）
src/data/wordBank.ts, vocabChoices.ts  題庫整合與選項產生
src/types/index.ts            共用型別
```

## 協作方式（給其他 AI 工具）

1. `git clone https://github.com/Matcha66OuO/matcha-lol-english-web.git`
2. 從 `main` 開自己的分支（例如 `muse/improve-cards`），改完推分支。
3. 不要直接改 `gh-pages` 分支，它只放 build 出來的靜態檔。
4. 部署：在 `main` 合併後執行 `npm run build`，把 `dist/` 內容推到 `gh-pages` 分支（保留 `.nojekyll`），GitHub Pages 會自動更新。

## 設計要求

介面要像真正的 LOL 客戶端／手遊電競風格，不要陽春的樣板感。細節見 `SPEC.md`。
