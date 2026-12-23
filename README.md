# Matcha 英文排位訓練機 (Matcha LOL English Trainer)

黑金電競 LOL 風格的英文／多益練習 PWA：知識王 1v1 AI 對決（7 題標準／5 題快打、末題加倍、速度計分、自動配對或指定 AI／Boss、揭曉後依勝負結算 LP）、收集圖鑑與成就、自適應排位（依 CEFR／段位在程度窗口內出題）、十題定級、間隔複習卡片、戰績統計。純前端，進度存在瀏覽器 localStorage（key: `matcha_lol_english_web_v1`），沒有後端。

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
node scripts/test-duel.mjs    # 對決結算、舊存檔、晉級賽與成就測試
node scripts/audit-bank.mjs   # 題庫檢查：重複、缺欄位、簡體字、各類題數下限、正確答案長度線索（嚴格最長不得超過 40%）
```

改完請至少跑 `npm run build`、`npm run lint`、`node scripts/audit-bank.mjs`，三個都要通過。

## 技術

- React 19 + TypeScript + Vite，`base: './'`（相對路徑，可部署在 GitHub Pages 子路徑 `/matcha-lol-english-web/`）
- Tailwind CSS v4、Framer Motion、lucide-react
- PWA：`public/manifest.webmanifest` + `src/offline-worker.js`（build 時由 `vite.config.ts` 產生 `sw.js`，只在 production 註冊）；已玩 3 題以上的非 standalone 玩家在自然斷點（完成一場或單字卡頁）會看到可關閉（14 天內不重複顯示）的安裝橫幅，iOS Safari 顯示加入主畫面與存檔匯出／匯入說明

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
src/data/toeicVocab.json      單字 3,831 題：[word, 音標, 詞性, 中文, CEFR, 主題, 來源, tier（內容特徵分配、凍結於資料）]
src/data/toeicGrammar.json    Part 5/6 文法 660 題（Part 6 共 229 題、Part 6 tier 5+ 高階池 65 題；物件陣列：id, term, prompt, answer, distractors, note, cefr, cat, topic, part, tier）
src/data/toeicPart2.json      Part 2 聽力應答 354 題（id, question, questionZh, answer, distractors, note, cefr, tier, trap, topic）
src/data/toeicParaphrase.json Part 7 同義替換 459 題（id, term, prompt, answer, distractors, note, cefr, tier, topic）
src/data/toeicListeningFoundation.json / toeicListeningAdvanced.json
                              Part 3/4 情境聽力 386 題（基礎 tier 1–3／進階 tier 4–6 分檔；tier 5+／C1 共 102 題；C1 唯一短文 82 篇，中位 53.5 字、平均 50.9 字）
src/data/toeicReadingFoundation.json / toeicReadingAdvanced.json
                              Part 7 短文閱讀 316 題（同上分檔；多數為一篇多題題組，依 CEFR 與難度 1–6 分級；tier 5+／C1 共 91 題；C1 唯一短文 64 篇，中位 53 字、平均 52.6 字）
src/data/toeicWordSkills.json 單字文法專練 568 題：詞彙搭配 117／詞形變化 99／同義反義 119／情境填空 136／文法弱點 97 題，依 CEFR 與難度 1–6 分級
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

## 990 高分路徑與弱點專練

題目以 TOEIC 高頻職場主題、搭配、詞形、時態語態、介系詞與連接詞為主，依 CEFR A2–C1 與難度 1–6 分級，並在目前程度窗口內出題。CEFR 標籤與難度 tier 分開：990 是訓練難度、不是 CEFR 等級（TOEIC 上限在 C1 區間，宗師／王者標 C1）；高頻 C1 題以明確 tier 6 進 990 池，不灌水標成 C2，冷門法律／金融／學術 C2 題已同 ID 換成高頻職場題；高分段加入推論與速度訓練；弱點診斷依題型、主題與文法分類統計，以平滑錯誤率與信心等級避免小樣本誤判，優先推薦同程度同類題，改善後自動降權重。990 限時模擬結算會分聽力、閱讀、文法、字彙報告正確率與節奏，並指出下一步專練分項。此設計以朝 990 滿分補強為目標，但不保證考試滿分。
