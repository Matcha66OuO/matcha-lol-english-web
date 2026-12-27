# 專案進度

更新日期：2026-12-27（台北時間）。進度有變，就在同一個 PR 更新這份。
怎麼協作請看 [AGENTS.md](../AGENTS.md)。

## 目前線上版

**V2.16**（2026-12-27 發佈）：https://matcha66ouo.github.io/matcha-lol-english-web/

已經有的東西：

- **每天的主線：** 首頁的「今日戰役」，先複習最多 5 題到期的弱點，再打一場對戰。
- **首頁個人框：** 最上面顯示裝備中的頭像、特效框、名字和稱號，點頭像換造型。
- **定級：** 10 題，開始前先選自評程度（影響起始難度和初次估計）。之後邊玩邊修正。
- **難度升降：** 連錯 2 題就先出簡單的，跨場也算。程度判錯時，模擬約 3 場會調回來。
- **預測分：** 全站只有一個，並顯示範圍；答滿 100 題前標示「初步估計」。
- **長篇：** 預測 850 分以上，才會出現長閱讀和長聽力（20 組，共 60 題）。
- **複習：** 一個弱點要在三個不同的日子答對，才算牢記。
- **選題：** 優先出沒看過的題目，測試要求重複率在 8% 以下。
- **獎勵：** 對戰金幣、每日與每週寶箱、動態特效框、5 個收藏套組。數字見 [README](../README.md#獎勵節奏)。
- **試玩回饋：** 首頁底部可以匯出回饋檔，用 `scripts/analyze-testers.mjs` 彙整。

## 進行中

要開工的人，請在自己的 PR 裡加一行，寫明會動到哪些檔案。

| 工作 | 誰 | 會動到哪裡 |
| --- | --- | --- |
| V2.17（[PR 28](https://github.com/Matcha66OuO/matcha-lol-english-web/pull/28)）：今天的收穫、首頁精簡、段位和預測分的說明、每週任務替代路線。已寫好，等別家 AI 檢查，再由業主決定合併和上線 | Claude | `harvest.ts`（新）、`srsEngine.ts`、`campaign.ts`、`weekly.ts`、`predictedScore.ts`、`storage.ts`、`saveMerge.ts`、`BattleLobby.tsx`、`MatchSummaryModal.tsx`、`Practice.tsx`、`Journey.tsx`、`StudyTools.tsx`、`arena.css` |
| V2.18（[PR 30](https://github.com/Matcha66OuO/matcha-lol-english-web/pull/30)，疊在 V2.17 上面）：入門題、新手村、中篇閱讀，並修正長篇題難度算錯。已寫好，等別家 AI 檢查，再由業主決定合併和上線 | Claude | `village.ts`（新）、`gloss.ts`（新）、`Beginner.tsx`（新）、`toeicStarter.json`（新）、`toeicMid.json`（新）、`adaptiveEngine.ts`、`wordBank.ts`、`vocabChoices.ts`、`duel.ts`、`practice.ts`、`study.ts`、`srsEngine.ts`、`storage.ts`、`QuestionCard.tsx`、`RankedView.tsx`、`PlacementView.tsx`、`MatchSummaryModal.tsx`、`App.tsx` |
| V2.19（[PR 29](https://github.com/Matcha66OuO/matcha-lol-english-web/pull/29)，疊在 V2.17 上面）：抹茶貓 Matcha 養成兼帳號等級、App 內改名「喵上王者」並換圖示。已寫好，等別家 AI 檢查，再由業主決定合併和上線 | Claude | `cat.ts`、`growth.ts`、`MatchaCat.tsx`、`Matcha.tsx`、`cat.css`（以上都是新的）、`AvatarSkin.tsx`、`App.tsx`、`BattleLobby.tsx`、`MatchSummaryModal.tsx`、`Practice.tsx`、`Showcase.tsx`、`Journey.tsx`、`storage.ts`、`saveMerge.ts`、`index.html`、`public/` 圖示 |
| V2.20（[PR 31](https://github.com/Matcha66OuO/matcha-lol-english-web/pull/31)，疊在 V2.19 上面）：每週魔王取代每週任務，12 隻魔王各有特效框，AI 對手會說話。已寫好，等別家 AI 檢查，再由業主決定合併和上線 | Claude | `boss.ts`、`bosses.ts`、`bossDrill.ts`、`rivals.ts`、`Boss.tsx`、`BossArt.tsx`、`BossFrames.tsx`、`BossFramesMore.tsx`、`bossFrameKit.tsx`、`boss.css`（以上都是新的）、`weekly.ts`、`daily.ts`、`duel.ts`、`cat.ts`、`growth.ts`、`profile.ts`、`storage.ts`、`saveMerge.ts`、`App.tsx`、`AvatarSkin.tsx`、`BattleLobby.tsx`、`Journey.tsx`、`Matcha.tsx`、`MatchaCat.tsx`、`MatchSummaryModal.tsx`、`Practice.tsx`、`arena.css` |

## 接下來

業主 2026-12-27 選了這個版本順序。每一版開工、合併和上線前仍要再問業主。

- **V2.20 上線當天：** 把 `src/engine/bosses.ts` 的 `SEASON_START` 改成那一週的星期一，第一輪才會從加班魔王開始。
- **真人試玩：** V2.17 到 V2.20 都做好、檢查過才開始（業主 2026-12-27 決定）。5 到 10 人，至少一週。看四個回訪數字，也用作答紀錄校準題目難度。
- **之後再談：** 每週成長報告（#22）、機場情境冒險（#23）、五分鐘快玩（#24）。

其他待辦（還沒排進版本）：

1. **題庫輪流抽查：** 每次抽一種題型，由不同的 AI 獨立作答再對答案，抓出雙重正解和不自然的英文。
2. **補齊題型：** 圖表題、三篇閱讀、Part 1 照片題。聽力新題需要錄音。
3. **雲端存檔，再做每週聯賽：** 現在換手機或清除瀏覽器資料，進度就會不見。設定方式見 [STAGE3_SUPABASE_SETUP.md](STAGE3_SUPABASE_SETUP.md)。
4. **正式上架前：** 查「喵上王者」的商標、換掉網址和 repo 名稱裡的 LOL、確認錄音的商用授權、加上「與 ETS 無關」的聲明。

還沒排時間：在實體手機上測試。到目前為止，手機畫面都是用電腦上的 Chrome 模擬。

## 已知限制

- 魔王的血量只用模擬算過。12 隻輪完一季後只有復刻，要新魔王得再畫。
- Matcha 的升級速度只用模擬算過。名稱「喵上王者」只在網路上初步查過沒有同名 App，還沒查商標。
- 難度和獎勵節奏只用模擬玩家驗證過，還沒有真人數據。
- 長聽力和入門聽力是語音合成，還沒有人逐段聽過；入門聽力只用語音辨識核對過文字。
- 完全不會的模擬玩家，14 場內大多還留在新手村。這是刻意的，但真人會不會覺得太久還不知道。
- 預測分沒有和真實多益成績對照過，不能當成正式估分。
- 進度只存在玩家自己的瀏覽器裡。
- 題庫就在公開的 repo 裡，任何人都看得到答案。

## 最值得別人檢查的地方

- **V2.20 改到的部分（優先）：** 新存檔欄位 `boss`、`trophies`、`rivals` 的讀寫與合併；每週寶箱能不能重複領；換週、改手機日期、兩台裝置同步時，魔王的血量和擊殺次數對不對。
- **V2.19 改到的部分（優先）：** 新存檔欄位 `growth` 的讀寫、合併和舊存檔換算；有沒有辦法不練習就拿到經驗值，或重複領升級獎勵。
- **V2.18 改到的部分（優先）：** 入門題和中篇閱讀有沒有雙重正解；新手村的進出條件；提示和教過的字會不會讓能力估計虛高；長篇題改用較低的難度後，高分玩家的升降是否合理。
- **V2.17 改到的部分：** 新存檔欄位 `gains`、`campaigns` 和 `weekly.campaigns` 的讀寫與合併；「今天的收穫」會不會說錯話，例如沒答錯過卻說答錯過。
- **V2.16 改到的部分（優先）：** 答題時間上限從 60 秒放寬到該題時限、寶箱抽獎依據改成存檔裡的 `giftSeed`、新的 `log` 欄位讀寫與合併。
- **V2.15 新增的部分：** `src/engine/gifts.ts` 的每日與每週寶箱，改手機日期或匯入舊存檔能不能重複領；`src/data/toeicLong.json` 的 60 題，有沒有雙重正解。
- `src/engine/adaptiveEngine.ts`：出題與難度升降，最複雜，也最影響體驗。
- `src/engine/storage.ts`、`src/services/saveMerge.ts`：存檔讀寫與合併，出錯會讓玩家失去進度。
- `src/data/`：約 8,700 題，自動檢查抓不到「其他選項其實也對」。

## 版本紀錄

- **V2.16**（[PR 27](https://github.com/Matcha66OuO/matcha-lol-english-web/pull/27)）：修好 V2.15 的 8 個問題（#5 到 #12）、定級後前兩場放緩、試玩回饋檔加每日與每場紀錄。業主決定先上線，別家 AI 的檢查之後補。
- **V2.15.1**（[PR 26](https://github.com/Matcha66OuO/matcha-lol-english-web/pull/26)）：首頁顯示頭像和特效框，分享名片的特效框不再被切邊。
- **V2.15**（[PR 4](https://github.com/Matcha66OuO/matcha-lol-english-web/pull/4)）：難度緩升緩降、10 題定級、長篇題組、寶箱與特效框。
- **V2.14**（[PR 2](https://github.com/Matcha66OuO/matcha-lol-english-web/pull/2)）：今日戰役、題目不重複、獎勵節奏、畫面瘦身、試玩回饋。
- **V2.13**（[PR 1](https://github.com/Matcha66OuO/matcha-lol-english-web/pull/1)）：單一預測分、跨天複習、連續天數修正、對戰畫面瘦身。
- 更早的版本請看 `git log`。
