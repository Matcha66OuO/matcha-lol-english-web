# 頭像製圖說明（給 Codex）

目標：把玩家頭像全部換成跟新版抹茶貓同一個畫風。一共 56 個，分批畫，業主看過喜歡再畫下一批。

**目前進度：** 58 個都已經換好，成品在 `src/art/avatar/`。只剩 `avatar-aurora` 極光獨角獸要重畫，造型離《彩虹小馬》的公主遠一點。下面的分批清單留作紀錄，不用再畫。

## 畫風

- 以新版抹茶貓為準，參考圖在同一個分支的 `src/art/cat/`：`stand.webp`、`wave.webp`、`tea.webp`、還有 `src/art/avatar/avatar-cat-25.webp`。
- 粗黑線、飽和的顏色、亮面和陰影分明，有正式手機遊戲的質感。眼睛大而有神，有角色個性。
- 抹茶貓手臂全白，尾巴只有尾端是綠色，不要條紋。衣服不一定要綠色。
- 頭像在手機上只有 84 像素，縮小後要一眼認得出是誰。臉要大，小東西少一點。
- 名字只是主題，造型、表情、道具都可以自由發揮，越有趣越好。
- 每隻都要是原創角色，不要像任何現有遊戲或動漫的角色。額頭不要放月亮這類容易撞到知名角色的記號。
- 同類的角色（貓、狐、狼、獅、虎）要用不同的頭飾、髮型或主色，縮小後輪廓就分得出來。
- 道具照珍奶柴犬的大小，放在胸前。

## 檔案規格

- 每張 1024 × 1024 像素，PNG，透明背景。
- 只畫角色的頭和胸口，正面或微側面。臉放在中間偏上，頭頂離上緣約 60 像素，身體可以直接切到下緣。
- 不要畫背景、外框、文字。App 會自己加背景和特效框，外框會蓋住四邊各約 50 像素，重要的東西不要放在邊邊。
- 檔名用下面表格的 id，例如 `avatar-fox.png`。
- 放在 `chatgpt/art-assets` 分支的 `docs/handoff/proposals/avatars/`，再附一張全部排在一起的總覽圖。

## 第一批：8 個（已完成）

8 個都能用，畫風以這批為準，成品在 `src/art/avatar/`。只請重畫一個：`avatar-cat-50` 翠玉騎士縮小後和一般抹茶貓分不出來，請拿掉耳機和蝴蝶結，改戴翠玉金邊的頭盔，露出耳朵和臉。深夜月貓額頭的月亮已經移到圍巾上，不用重畫。

| id | 名字 | 點子（可以不照做） |
| --- | --- | --- |
| avatar-cat-50 | Matcha・翠玉騎士 | 抹茶貓穿翠玉和金色的盔甲，沉穩可靠 |
| avatar-cat-100 | Matcha・茶園貓王 | 抹茶貓戴王冠、披紅色披風，王者氣勢 |
| avatar-mooncat | 深夜月貓 | 另一隻貓，深藍毛色，半夜還很有精神 |
| avatar-fox | 霓虹小狐 | 霓虹燈配色的狐狸，愛玩、機靈 |
| avatar-panda | 會議熊貓 | 開會開到有黑眼圈的熊貓 |
| avatar-shiba | 珍奶柴犬 | 抱著珍珠奶茶的柴犬 |
| avatar-owl | 符文貓頭鷹 | 會發光符文的聰明貓頭鷹 |
| avatar-dragon | 990 緋龍 | 紅色的龍，最稀有的一級，要有壓迫感 |

## 第二批：牌位頭像 9 個（接下來畫這些）

越後面越稀有，氣勢要一級比一級強。

| id | 名字 |
| --- | --- |
| avatar-rank-bronze | 蒸汽熊仔 |
| avatar-rank-silver | 月影雪兔 |
| avatar-rank-gold | 旭日隼 |
| avatar-rank-platinum | 潮汐水母 |
| avatar-rank-emerald | 森靈樹蛙 |
| avatar-rank-diamond | 冰晶雪狼 |
| avatar-rank-master | 星環祭司 |
| avatar-rank-grandmaster | 烈焰鬼武者 |
| avatar-rank-challenger | 天翼獅皇 |

## 第三批：其他 39 個

| 稀有度 | id 和名字 |
| --- | --- |
| 普通 | `avatar-frog` 期限青蛙、`avatar-deer` 鈴鐺小鹿、`avatar-bee` 期限蜜蜂、`avatar-duck` 報表小鴨、`avatar-sheep` 排班綿羊、`avatar-mouse` 快捷小鼠、`avatar-chick` 早餐店小雞、`avatar-sloth` 加班樹懶 |
| 稀有 | `avatar-robot` 收件匣機器人、`avatar-penguin` 出差企鵝、`avatar-koala` 會議無尾熊、`avatar-raccoon` 檔案浣熊、`avatar-octopus` 多工章魚、`avatar-seal` 合約海豹、`avatar-hedgehog` 備忘刺蝟、`avatar-squirrel` 庫存松鼠、`avatar-otter` 讀書水獺、`avatar-capybara` 泡湯水豚、`avatar-dino` 雞排小恐龍、`avatar-flamingo` 拍照紅鶴 |
| 史詩 | `avatar-bat` 聽力夜蝠、`avatar-knight` 文法騎士、`avatar-wizard` 字彙法師、`avatar-phoenix` 連勝鳳凰、`avatar-lion` 金色守門獅、`avatar-tiger` 簡報老虎、`avatar-whale` 港灣鯨魚、`avatar-shark` 談判鯊魚、`avatar-butterfly` 櫻花蝴蝶、`avatar-eagle` 市場雄鷹、`avatar-beaver` 練功河狸、`avatar-cheetah` 閃電獵豹、`avatar-giraffe` 戴錶長頸鹿、`avatar-hound` 魔王獵犬、`avatar-wolf` 霜原白狼 |
| 傳說 | `avatar-aurora` 極光獨角獸、`avatar-astronaut` 990 太空人、`avatar-comet` 990 彗星貓、`avatar-ninetails` 九尾靈狐 |
