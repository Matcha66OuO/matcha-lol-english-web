# 喵上王者 · 對戰學英文

黑金電競風的英文／多益練習遊戲（PWA），主角是抹茶貓 Matcha。V2.18 之前叫「Matcha 英文排位訓練機」，repo 和網址沿用舊名。

內容有：知識王 1v1 AI 對決（7 題標準／5 題快打、末題加倍、速度計分、自動配對或指定 AI／Boss、揭曉後依勝負結算 LP）、收集圖鑑與成就、自適應排位（依 CEFR／段位在程度窗口內出題）、十題定級、間隔複習卡片、戰績統計。純前端，進度存在瀏覽器 localStorage（key: `matcha_lol_english_web_v1`），沒有後端。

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

改完請跑 `npm run check`，會一次執行建置、lint、題庫檢查和全部測試，要全部通過。

## 難度與定級（V2.15）

- 定級 10 題，開始前可選自評程度（影響起始難度和初次估計，之後依作答持續校正）；定級後前 28 題會加速校正，其中前兩場的題目會再簡單一點。
- 每題依該科能力出題，目標答對率約七成五。連錯 2 題先降難度，連錯 3 題再降更多，跨場也算。
- 近 9 題結果和預估明顯不合時，能力值會加快移動，並帶動其他科。
- 預測多益 850 分以上，排位約每 18 題出現一組長閱讀或長聽力（一篇三題，`src/data/toeicLong.json`）。
- 以上都是用模擬玩家調的；題目難度還沒有用真人作答校準。

## 新手村與中篇閱讀（V2.18）

- 定級前可以選「幾乎不會」，不做定級題，直接從鐵牌 IV 的新手村開始。能力估計低於 560 的人也會自動進新手村，最近 10 題答對 8 題、或估計到 660 以上就畢業。
- 新手村（`src/engine/village.ts`）：開場先教 3 個字，同一場就考這 3 個字。對手較弱，在鐵牌輸了不扣 LP。上次答錯的字，下一場會先教再考。題目從單字、片語、短句，慢慢加進聽力、文法和短文。
- 入門題（難度 150 到 450）可以點單字看中文，也可以看中文提示或刪掉兩個錯的答案。提示不扣分，但能力估計會動得比較少。
- 閱讀能力到白金，排位開始出現中篇閱讀（80 到 226 字，一篇 2 到 3 題），至少間隔 18 題。

## 看得見的進步（V2.17）

- 熱身和結算會顯示「今天的收穫」（`src/engine/harvest.ts`）：當天前進一步的弱點，熱身和對戰合在一起算。只有在三個不同日子答對才會說「攻克」。
- 首頁只顯示預測分的範圍和下一個小目標；聽力、閱讀的分項和距離目標的分數在「戰績」。還沒定級時，先不顯示獎勵之路和每日任務，除非有獎勵可領。
- 段位看排位輸贏，預測分看題目難度和對錯，兩者分開計算。

## 主畫面、徽章與加分（V2.21）

- 主畫面的入口名稱固定，不會隨狀態改變：「積分對戰」最大，下面是「自由練習」和「單字亂鬥」。上一場打完但還沒看結算時，按「積分對戰」會先到結算；看過就開新的一場。
- 徽章一次戴一個，會顯示在首頁、對戰和結算畫面的名字旁邊。段位的戰徽只代表段位，不算徽章；舊存檔裡的資料都保留。
- 實力比段位高時，贏一場會多加 LP，最多 20。一場勝利連同每日加分最多 60 LP，沒加完的每日加分留到下一場。
- 題組每題作答後先不說對錯，避免洩漏下一題；答完最後一題，一次公布每題的題目、你選的和正解。

## 解答分兩步看（V2.24）

- 作答後先只顯示「你選的」和「正解」，各附中文意思。答對時只有正解。
- 點「看詳解」才出現全部選項的中文、為什麼是這個答案、例句和加入單字卡。答對、答錯、超時都能點；題組每一題的解析也在這裡。
- 限時和 990 模擬的聽力題，對戰中不顯示中文，賽後檢討才看得到。

## Matcha 養成與等級（V2.19）

- 長相照舊（業主 2026-12-28 看過五種新畫風後決定留著）：粗線條、蝴蝶結、綠條紋。有平常、開心、難過、睡覺四種樣子，都畫在 `src/components/MatchaCat.tsx`。
- 抹茶貓 Matcha 就是帳號等級。輸贏都會長大，永遠不會掉級，也不影響配對、LP、預測分和出題。
- 經驗值（`src/engine/growth.ts`）：答一題 1、答對再加 1、對戰一場 10、贏了再加 5、今日戰役 40、弱點前進一步 5、攻克弱點 25、第一次定級 40、單字卡一張 1。
- 每天前 300 點全拿，之後算五分之一；攻克和定級不受限。改手機日期不會重算。
- 升級需要的經驗從 40 慢慢增加到 320 為止，所以每天玩一點的人，最久大約 4 天升一級。測試模擬的天數：

| | Lv.10 | Lv.25 | Lv.50 | Lv.100 |
| --- | --- | --- | --- | --- |
| 每天今日戰役加一場 | 8 天 | 35 天 | 117 天 | 293 天 |
| 每天三場 | 5 天 | 23 天 | 76 天 | 191 天 |

- Lv.1、10、25、50、100 各有一個造型，五階的名字和配件在 `src/engine/cat.ts`。Lv.100 之後等級繼續往上，每 50 級多一顆「覺醒星」，150 和 200 級各有一種稀有毛色。
- 每級 20 金幣、每 10 級 200 金幣，另外每隔幾級有專屬的配件、毛色、房間、頭像或特效框，寶箱不會開出來。
- V2.19 之前的存檔會用過去的作答、對戰、複習紀錄換算經驗值，第一次點 Matcha 時一次領完。

## 每週魔王（V2.20）

- 每週一換一隻魔王，取代原本的三個每週任務。平常的練習就會扣血，答錯和輸掉不會補血，題目也不會因此變難。規則在 `src/engine/boss.ts`。
- 血量 13,000。當天第一場對戰 2,000，之後每場 1,000；今日戰役 1,500；答對一題 200，答對本週主題再加 100；弱點前進一步 300；攻克 1,000；單字卡一張 100。
- 每天前 3,200 點全算，之後算三分之一。改手機日期不會重算。測試模擬 400 週，一般在第幾天打倒：

| 玩法 | 第幾天打倒 |
| --- | --- |
| 只打對戰，每天一場 | 第 5 天（答對率 50% 或 75% 都是） |
| 今日戰役加一場 | 第 4 天 |
| 每天三場 | 第 3 天 |
| 每天一場，缺兩天 | 第 7 天 |
| 只有週末，每天三場 | 打不倒，等復刻 |

- 打掉一半拿 100 金幣，打倒開每週寶箱（250 金幣加一件稀有以上收藏），總數和原本的每週任務一樣是 350。寶箱忘了開會留著。
- 沒打倒就逃走，不扣任何東西。12 隻自動輪一輪約一季，之後復刻，不必更新程式。
- 每隻有自己的特效框和徽章。框在第一、二、三次打倒時是銅、銀、金。
- 打倒 3、6、9、12 隻不同的魔王，Matcha 各有一個新造型。
- 第一輪從 2026-12-28（星期一）的加班魔王開始，見 `src/engine/bosses.ts` 的 `SEASON_START`。上線後不能再改，否則玩家看到的日期會全部移位。那天之前就更新的人，會先遇到同一隻，多幾天可以打。
- V2.19 之前的存檔：更新當週已經做的練習會換算成傷害，最多先打掉快一半；那一週已經開過每週寶箱的不換算，因為已經領過獎了。

## 單字亂鬥（V2.22）

- 主畫面的「單字亂鬥」：60 秒內看英文、點中文，一個接一個。答對加 1 秒（第 31 個起 0.5 秒、第 61 個起 0.25 秒），答錯扣 3 秒並中斷連擊。規則在 `src/engine/brawl.ts`。
- 每題四個選項：正解、兩個很接近的、一個差比較多的。新手的前 5 題只有一個接近的；連擊 30 以上，三個都接近。
- 選項全部事先寫好，在 `src/data/brawlSets.json`（241 組、1,769 個字）。同一組裡任兩個字意思接近，但不能都說得通；`far` 指定兩組別的領域，用來出差比較多的那個。加字之後跑 `node scripts/test-v222.mjs`，會比對題庫裡每個字的所有意思，抓出重疊的選項。
- 開頭的字比玩家程度簡單，答對越多越難，答錯就退回簡單一點。答錯的字隔 5 題再出現，再錯就隔 9 題再一次；等待複習的字也會混進來，每場最多 3 個。
- 每 10 連擊加一倍分數，最多 6 倍；10、30、50、100 連擊有額外加分。
- 獎勵每天只算前 100 個答對的字：最多 50 金幣、50 點 Matcha 經驗、1,000 點魔王傷害。答對 4 個字算每日目標的 1 題。
- 答錯的字會排進複習，每天最多 10 個；已經在複習裡的字，進度不會被影響。
- 因為選擇題按得快、可以用猜的，所以不影響段位、LP、能力估計、預測分和答對率。

## 模擬考（V2.26）

- 主畫面的「模擬考」：照多益的題型、比例和速度縮短，可選 15 分鐘 25 題或 30 分鐘 50 題。現有 15 分鐘 3 回、30 分鐘 2 回，共 175 題，全部新寫，不會出現在對戰和練習。
- 多益正式測驗是 200 題、聽力約 45 分鐘、閱讀 75 分鐘（[IIBC 官方說明](https://www.iibc-global.org/english/toeic/test/lr/about/format.html)）。縮短後各部分的題數：

| | Part 1 | Part 2 | Part 3 | Part 4 | Part 5 | Part 6 | Part 7 | 合計 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 正式 | 6 | 25 | 39 | 30 | 30 | 16 | 54 | 200 |
| 30 分鐘 | 1 | 6 | 9 | 9 | 8 | 4 | 13 | 50 |
| 15 分鐘 | 1 | 3 | 6 | 3 | 3 | 4 | 5 | 25 |

- Part 3、4 一組固定三題，Part 6 一篇固定四格，所以不能完全等比例。
- 聽力由錄音帶著走，只播一次，不能回頭；停頓已經錄在音檔裡（Part 1、2 五秒，Part 3、4 每題八秒）。閱讀每題 45 秒，可以跳題和改答案，時間到自動交卷。
- 考到一半離開，會記在另一個 `localStorage` 欄位 `matcha_mock_exam_run_v1`，一天內可以接著考。它不屬於存檔，也不會同步。
- 考後分析（`src/engine/predictedScore.ts` 的 `examScore`）：依每題難度和有沒有猜對的可能，估出這次的分數範圍，模擬中約 77% 的人真實分數在範圍內；再顯示離 860 分多遠、各題型答對率，以及最該補的一項。聽力或閱讀寫不到一半就不估分。
- 答對率怎麼換成分數：多益沒有公開換算表，這裡取兩份民間對照表（[PREP](https://prepedu.com/zh-hant/blog/toeic-listening-and-reading-score)、[Lume](https://lumetest.com/blog/toeic/toeic-score-chart-conversion)）的中間值，所以同樣答對七成，閱讀分數會比聽力低。五回題目共用一把尺，比較簡單的那回不會因此比較高分。
- 每回第一次考，答對一題 4 金幣，平常的預測分也會往這次的結果靠近約四分之一（換算表不是官方的，所以不動太多）；重考不再給金幣，也不改預測分。不影響段位和 LP。
- 題目在 `src/data/mock/`，`k` 是正解的位置，`r` 是難度。改了聽力題要重跑 `scripts/generate-mock-audio.py`。

## 獎勵節奏

- 每日寶箱：完成今日戰役可開，15% 開出收藏，否則 30／50／100 金幣。每週寶箱：打倒每週魔王可開，250 金幣加一件稀有以上收藏。
- 收藏套組（`src/engine/sets.ts`）集滿送專屬特效框。

- 對戰：勝 60、和 40、敗 25 金幣；自由練習每題答對 4 金幣；今日戰役每天 60 金幣。
- 寶箱 200 金幣；指定兌換：普通 300、稀有 450、史詩 800、傳說 1500。
- 模擬中階玩家並領完所有任務：每天 1 場，30 天約買 33 箱；每天 3 場，30 天內會收齊 59 件寶箱收藏。

## 試玩回饋

首頁底部與「戰績 → 設定」都能傳送試玩回饋檔。把收到的檔案放進同一個資料夾，執行 `node scripts/analyze-testers.mjs <資料夾>`。
彙整結果會列出難度感受、預測分對照，以及四個回訪數字：定級完成、第一場後再玩、連輸兩場後離開、第七天後回來。V2.16 之前的存檔沒有第一場的紀錄，回訪數字會顯示「—」。

請 iPhone 試玩者先用 Safari「加入主畫面」，再從主畫面開始玩。Safari 會清掉連續使用 7 天都沒打開的網站資料，而且主畫面版和 Safari 的進度是分開的。

## 技術

- React 19 + TypeScript + Vite，`base: './'`（相對路徑，可部署在 GitHub Pages 子路徑 `/matcha-lol-english-web/`）
- Tailwind CSS v4、Framer Motion、lucide-react
- PWA：`public/manifest.webmanifest` + `src/offline-worker.js`（build 時由 `vite.config.ts` 產生 `sw.js`，只在 production 註冊）；已玩 3 題以上的非 standalone 玩家在自然斷點（完成一場或單字卡頁）會看到可關閉（14 天內不重複顯示）的安裝橫幅，iOS Safari 顯示加入主畫面與存檔匯出／匯入說明

## 目錄

```
index.html                 入口與 PWA meta
SPEC.md                    原始設計規格（風格、功能需求）
scripts/audit-bank.mjs     題庫稽核腳本
scripts/analyze-testers.mjs 彙整試玩回饋檔：難度感受、預測分對照、答對率異常的題目
docs/DATA_SOURCES.md       外部資料來源與授權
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
src/engine/campaign.ts        今日戰役：最多 5 題到期複習＋一場對戰，每天發一次獎勵
src/engine/gifts.ts           每日、每週寶箱（內容由日期決定，重新整理不會重抽）
src/engine/rankRewards.ts     段位獎勵；定級跳過的段位獎勵改為每贏一場補發一階
src/engine/testerReport.ts    試玩回饋檔內容
src/engine/playLog.ts         每日作答數與每場勝負紀錄、回訪數字的算法
src/engine/storage.ts         localStorage 進度讀寫（改資料格式要注意相容舊進度）
src/engine/speech.ts, sound.ts 發音與音效
src/data/toeicVocab.json      單字 4,881 題：[word, 音標, 詞性, 中文, CEFR, 主題, 來源, tier（內容特徵分配、凍結於資料）]
src/data/toeicGrammar.json    Part 5/6 文法 920 題（物件陣列：id, term, prompt, answer, distractors, note, cefr, cat, topic, part, tier）
src/data/toeicPart2.json      Part 2 聽力應答 381 題（id, question, questionZh, answer, distractors, note, cefr, tier, trap, topic）
src/data/toeicParaphrase.json Part 7 同義替換 626 題（id, term, prompt, answer, distractors, note, cefr, tier, topic）
src/data/toeicListeningFoundation.json / toeicListeningAdvanced.json
                              Part 3/4 情境聽力 416 題（基礎 tier 1–3／進階 tier 4–6 分檔；tier 5+／C1 共 102 題；C1 唯一短文 82 篇，中位 53.5 字、平均 50.9 字）
src/data/toeicReadingFoundation.json / toeicReadingAdvanced.json
                              Part 7 短文閱讀 401 題（同上分檔；多數為一篇多題題組，依 CEFR 與難度 1–6 分級；tier 5+／C1 共 91 題；C1 唯一短文 64 篇，中位 53 字、平均 52.6 字）
src/data/toeicStarter.json    入門題：236 個單字、88 個片語與短句、160 題（另含點字用的中文對照）
src/data/toeicMid.json        中篇閱讀 16 組 42 題
src/data/toeicLong.json       長篇題組 20 組 60 題（長閱讀 208–270 字、長聽力 137–163 字；錄音由 scripts/generate-long-audio.py 以 Kokoro 產生）
src/data/toeicWordSkills.json 單字文法專練 656 題，依 CEFR 與難度 1–6 分級
src/data/sentenceZh.json      答題後顯示的中文翻譯：sentences（文法、同義替換、單字專練）、replies（Part 2 的回答）。改英文句子時要一起改
src/data/optionZh.json         選項的中文意思，順序是 [正解, ...其他選項]。改了選項要一起改，再跑 node scripts/audit-bank.mjs --accept-options
src/data/wordFrequency.json   單字常用程度，決定同級單字的難易順序
src/data/legacyWordBank.ts    舊題庫（保留給已存進度）
src/data/wordBank.ts, vocabChoices.ts  題庫整合與選項產生
src/types/index.ts            共用型別
```

## 協作方式（給其他 AI 工具）

先讀 [AGENTS.md](AGENTS.md)（分工、檢查方式、不能踩的線）和 [docs/STATUS.md](docs/STATUS.md)（目前進度與接下來的順序）。

部署：業主同意並合併到 `main` 後，執行 `npm run build`，把 `dist/` 內容推到 `gh-pages` 分支（保留 `.nojekyll`），GitHub Pages 會自動更新。不要手動修改 `gh-pages`。

## 設計要求

介面要像真正的 LOL 客戶端／手遊電競風格，不要陽春的樣板感。細節見 `SPEC.md`。

## 990 高分路徑與弱點專練

題目以 TOEIC 高頻職場主題、搭配、詞形、時態語態、介系詞與連接詞為主，依 CEFR A2–C1 與難度 1–6 分級，並在目前程度窗口內出題。CEFR 標籤與難度 tier 分開：990 是訓練難度、不是 CEFR 等級（TOEIC 上限在 C1 區間，宗師／王者標 C1）；高頻 C1 題以明確 tier 6 進 990 池，不灌水標成 C2，冷門法律／金融／學術 C2 題已同 ID 換成高頻職場題；高分段加入推論與速度訓練；弱點診斷依題型、主題與文法分類統計，以平滑錯誤率與信心等級避免小樣本誤判，優先推薦同程度同類題，改善後自動降權重。990 限時模擬結算會分聽力、閱讀、文法、字彙報告正確率與節奏，並指出下一步專練分項。此設計以朝 990 滿分補強為目標，但不保證考試滿分。
