import type { Cefr, Grammar, StudyItem, Tier, Topic, Triple } from "../types";

type LegacyTier = 1 | 2 | 3 | 4;
type LegacyTopic = "科技研發" | "日常口說" | "健身生活" | "商務旅遊" | "文法片語";
type WordRow = [string, string, string, string, string, string, string, Triple, Triple];
type WordGroup = { tier: LegacyTier; cefr: Cefr; topic: LegacyTopic; rows: WordRow[] };
type GrammarRow = [string, string, string, Triple, string];

export const LEGACY_TOPICS: Record<LegacyTopic, Topic> = {
  科技研發: "職場辦公",
  日常口說: "日常溝通",
  健身生活: "日常溝通",
  商務旅遊: "旅遊交通",
  文法片語: "文法搭配",
};

const WORD_GROUPS: WordGroup[] = [
  { tier: 1, cefr: "A2", topic: "科技研發", rows: [
    ["cable", "/ˈkeɪbəl/", "n.", "纜線", "Connect the monitor to the laptop with an HDMI _____.", "用 HDMI 纜線把螢幕接到筆電上。", "cable 可指傳輸訊號或電力的線。wall socket 是牆上的插座。", ["socket", "switch", "battery"], ["插座", "開關", "電池"]],
    ["switch", "/swɪtʃ/", "n.", "開關", "Turn the main _____ to OFF before opening the case.", "打開外殼前，先將電源總開關轉到關閉的位置。", "名詞 switch 指開關。switch off 作動詞，表示關掉。", ["screen", "cable", "plug"], ["螢幕", "纜線", "插頭"]],
    ["label", "/ˈleɪbəl/", "n.", "標籤", "Check the _____ on the box for the model number.", "查看盒子上的標籤，確認型號。", "label 可以是貼紙，也可以是包裝上印的標示。", ["handle", "lid", "seal"], ["把手", "蓋子", "封條"]],
    ["screen", "/skriːn/", "n.", "螢幕", "The numbers on the _____ are too small to read.", "螢幕上的數字太小，看不清楚。", "on the screen 表示畫面上顯示的東西。", ["stand", "cable", "mouse"], ["支架", "纜線", "滑鼠"]],
    ["power supply", "/ˈpaʊər səˌplaɪ/", "n.", "電源供應器", "The desktop won't turn on until we replace its failed _____ with a working unit.", "我們得換掉故障的電源供應器，桌機才開得了機。", "a power supply 指一台設備。power 單獨用也可表示電力。", ["mouse pad", "desk lamp", "network cable"], ["滑鼠墊", "檯燈", "網路線"]],
    ["measure", "/ˈmeʒər/", "v.", "測量", "Use a ruler to _____ the width of the case.", "用尺測量外殼的寬度。", "measure the width 是測寬度。measurement 是測量或測量值。", ["draw", "cut", "cover"], ["畫", "切", "覆蓋"]],
    ["repair", "/rɪˈper/", "v.", "修理", "Can you _____ this fan so we can use it again?", "你能修好這台風扇，讓我們能再次使用嗎？", "repair a fan 和 fix a fan 都常見，fix 在口語裡更常用。", ["pack", "return", "remove"], ["打包", "退回", "移除"]],
    ["test result", "/ˈtest rɪˌzʌlt/", "n.", "測試結果", "The _____ shows that the battery lasted for six hours.", "測試結果顯示電池撐了六個小時。", "run a test 是做測試。get a test result 是取得測試結果。", ["test plan", "packing slip", "user guide"], ["測試計畫", "裝箱單", "使用指南"]],
    ["plug in", "/ˌplʌɡ ˈɪn/", "phr. v.", "插上電源", "Please _____ the charger before the battery runs out.", "請在電池耗盡前插上充電器。", "代名詞放中間，說 plug it in。拔掉可說 unplug it。", ["turn down", "put away", "take apart"], ["調低", "收起來", "拆開"]],
  ]},
  { tier: 1, cefr: "A2", topic: "日常口說", rows: [
    ["take a seat", "/ˌteɪk ə ˈsiːt/", "phr.", "請坐", "Please _____ while I get you a glass of water.", "我去幫你倒杯水，請先坐一下。", "接待訪客時，Please take a seat 是自然又有禮貌的說法。", ["stand back", "come along", "head out"], ["退後", "一起來", "出門"]],
    ["sounds good", "/ˌsaʊndz ˈɡʊd/", "phr.", "聽起來不錯", "If seven works for you, just text me “_____.”", "如果七點對你方便，傳訊息跟我說「聽起來不錯」就好。", "口語可省略 That，直接用 Sounds good 回應提議。", ["no chance", "too late", "my turn"], ["沒機會", "太晚了", "輪到我"]],
    ["on my way", "/ˌɑːn maɪ ˈweɪ/", "phr.", "我在路上", "I'm already _____, so I'll be there in ten minutes.", "我已經在路上了，所以十分鐘後就到。", "通常搭配 be 動詞。也可說 on my way to work。", ["at home", "on hold", "in bed"], ["在家", "等候接通", "躺在床上"]],
    ["never mind", "/ˌnevər ˈmaɪnd/", "phr.", "沒關係，不用了", "Did I ask you to look for my keys? _____, I found them.", "我有請你找我的鑰匙嗎？不用了，我找到了。", "收回請求時可以說 Never mind。安慰別人時則可說 Don't worry。", ["watch out", "come in", "hurry up"], ["小心", "進來吧", "快一點"]],
    ["pick up", "/ˌpɪk ˈʌp/", "phr. v.", "去接某人", "Can you _____ Mei at the station when her train arrives?", "Mei 的火車到站時，你能去車站接她嗎？", "接人可說 pick someone up。人用代名詞時一定放中間，如 pick her up。", ["drop off", "look after", "say goodbye to"], ["載某人下車", "照顧", "向某人道別"]],
    ["running late", "/ˌrʌnɪŋ ˈleɪt/", "phr.", "快遲到了", "I'm _____ because the bus got stuck in traffic.", "公車塞車，我快遲到了。", "I'm running late 指自己比預定時間晚，跟跑步無關。", ["on time", "already home", "free all day"], ["準時", "已經到家", "整天有空"]],
    ["help yourself", "/ˌhelp jərˈself/", "phr.", "請自行取用", "There are cookies on the table, so please _____.", "桌上有餅乾，請自己拿。", "說明拿什麼可加 to，例如 Help yourself to some tea。", ["take turns", "stay quiet", "wait outside"], ["輪流", "保持安靜", "在外等"]],
    ["out of town", "/ˌaʊt əv ˈtaʊn/", "phr.", "人在外地", "I'm _____ this weekend, but I'll be back in Taipei on Monday.", "這週末我人在外地，星期一才回台北。", "be out of town 常用來交代暫時離開平常居住或工作的城市。", ["at the door", "at my desk", "down the street"], ["在門口", "在辦公桌前", "在同一條街附近"]],
  ]},
  { tier: 1, cefr: "A2", topic: "健身生活", rows: [
    ["warm up", "/ˌwɔːrm ˈʌp/", "phr. v.", "暖身", "We _____ with five minutes of easy cycling before each workout.", "每次訓練前，我們都會輕鬆踩五分鐘腳踏車來暖身。", "動詞寫 warm up。名詞可寫 warm-up。", ["cool down", "lie down", "speed up"], ["收操降速", "躺下", "加快速度"]],
    ["water bottle", "/ˈwɔːtər ˌbɑːtəl/", "n.", "水壺", "Fill your _____ with water before leaving for the gym.", "去健身房前，先把水壺裝滿水。", "fill A with B 是把 B 裝進 A 或用 B 裝滿 A。", ["gym bag", "locker", "towel"], ["健身包", "置物櫃", "毛巾"]],
    ["stretch", "/stretʃ/", "v.", "伸展", "After sitting all morning, I stand up and _____ my legs.", "坐了一整個上午後，我站起來伸展雙腿。", "stretch your legs 可指伸展雙腿，也可指起來走一走。", ["cross", "wash", "lift"], ["交叉", "清洗", "抬起"]],
    ["rest day", "/ˈrest deɪ/", "n.", "休息日", "Today's my _____, so I'm skipping the gym.", "今天是我的休息日，所以我不去健身房。", "take a rest day 表示安排一天暫停訓練。", ["leg day", "workout class", "gym session"], ["練腿日", "健身課", "一次健身訓練"]],
    ["healthy snack", "/ˌhelθi ˈsnæk/", "n.", "健康點心", "I packed an apple as a _____ to eat between lunch and dinner.", "我帶了一顆蘋果，當作午晚餐之間的健康點心。", "snack 是正餐之間吃的小點心，也可作動詞。", ["late dinner", "soft drink", "hot meal"], ["晚吃的晚餐", "汽水等軟性飲料", "熱食正餐"]],
    ["workout", "/ˈwɜːrkaʊt/", "n.", "一次健身訓練", "Her _____ includes twenty minutes of running and three sets of squats.", "她的一次健身訓練包括跑步二十分鐘和三組深蹲。", "名詞 workout 是一個字。動詞 work out 分開寫。", ["menu", "break", "commute"], ["菜單", "休息時間", "通勤"]],
    ["sore", "/sɔːr/", "adj.", "痠痛的", "My legs are _____ after yesterday's long bike ride.", "昨天騎了很久的腳踏車，今天我雙腿很痠。", "sore muscles 是痠痛的肌肉。tired 則多指累或需要休息。", ["dry", "asleep", "cold"], ["乾燥的", "睡著的", "冰冷的"]],
    ["jog", "/dʒɑːɡ/", "v.", "慢跑", "We usually _____ around the park at an easy pace before breakfast.", "我們通常在早餐前用輕鬆的速度繞公園慢跑。", "go for a jog 表示去慢跑一次。jogging 常指慢跑這項活動。", ["sprint", "swim", "skate"], ["衝刺快跑", "游泳", "滑冰"]],
  ]},
  { tier: 1, cefr: "A2", topic: "商務旅遊", rows: [
    ["receipt", "/rɪˈsiːt/", "n.", "收據", "Keep the _____ as proof that you paid for the headphones.", "保留收據，證明你已支付耳機的款項。", "receipt 裡的 p 不發音。a receipt for your purchase 指這筆購物的收據。", ["menu", "price tag", "shopping list"], ["菜單", "價目標籤", "購物清單"]],
    ["book a room", "/ˌbʊk ə ˈruːm/", "phr.", "訂房", "We need to _____ before the hotel sells out for the weekend.", "飯店週末的房間訂完前，我們得先訂房。", "book 作動詞等於 reserve。也可以 book a flight。", ["check out", "ask for a key", "cancel our stay"], ["退房", "索取鑰匙", "取消住宿"]],
    ["one-way ticket", "/ˌwʌn weɪ ˈtɪkɪt/", "n.", "單程票", "I already have a ride home, so I only need a _____ to Taichung.", "我回程已經有車可搭，所以只需要一張到台中的單程票。", "one-way 是單程。round-trip 是來回。", ["return ticket", "daily pass", "seat upgrade"], ["來回票", "一日通行票", "座位升等"]],
    ["in stock", "/ˌɪn ˈstɑːk/", "phr.", "有現貨", "The blue model is _____, so we can ship it today.", "藍色款有現貨，所以我們今天就能出貨。", "be in stock 表示可供購買。缺貨說 out of stock。", ["sold out", "on back order", "still in transit"], ["已售完", "待補貨", "仍在運送中"]],
    ["delivery address", "/dɪˈlɪvəri əˌdres/", "n.", "送貨地址", "Enter your _____ so the driver knows where to take your order.", "輸入送貨地址，讓司機知道訂單要送去哪裡。", "交貨地點可說 delivery address 或 shipping address。", ["phone number", "postal fee", "order number"], ["電話號碼", "郵資", "訂單編號"]],
    ["refund", "/ˈriːfʌnd/", "n.", "退款", "I asked for a full _____ because the order never arrived.", "訂單一直沒送到，所以我要求全額退款。", "a full refund 是全額退款。a partial refund 是部分退款。", ["deposit", "service fee", "price increase"], ["訂金", "服務費", "漲價"]],
    ["boarding pass", "/ˈbɔːrdɪŋ pæs/", "n.", "登機證", "Scan your _____ at the gate before you get on the plane.", "上飛機前，先在登機門掃描你的登機證。", "gate 是登機門。登機證通常列出 seat number 和 boarding time。", ["hotel key", "baggage tag", "credit card"], ["飯店鑰匙", "行李標籤", "信用卡"]],
    ["shipping fee", "/ˈʃɪpɪŋ fiː/", "n.", "運費", "The shop charges a _____ to send this package overseas.", "店家寄送這個包裹到海外會收運費。", "免運可以說 free shipping。charge a fee 表示收費。", ["room rate", "booking deposit", "return ticket"], ["房價", "預訂訂金", "來回票"]],
  ]},
  { tier: 1, cefr: "A2", topic: "文法片語", rows: [
    ["wait for", "/ˈweɪt fər/", "phr. v.", "等待……", "Let's _____ the next bus because this one is full.", "這班公車滿了，我們等下一班吧。", "wait 接等待的對象時用 for，例如 wait for the bus。", ["get off", "get on", "run after"], ["下車", "上車", "追趕"]],
    ["look at", "/ˈlʊk æt/", "phr. v.", "看向……", "Please _____ the camera and smile for the photo.", "請看著相機，拍照時笑一下。", "look at 指視線朝向某處。look for 是尋找。", ["look for", "look after", "turn off"], ["尋找", "照顧", "關掉"]],
    ["good at", "/ˈɡʊd æt/", "phr.", "擅長……", "Nina is _____ fixing bikes; she can fix a flat in five minutes.", "Nina 很擅長修自行車，她五分鐘就能修好破掉的輪胎。", "good at 可接名詞或 V-ing。提到對健康有益則用 good for。", ["afraid of", "tired of", "new to"], ["害怕……", "對……感到厭倦", "剛接觸……"]],
    ["on time", "/ˌɑːn ˈtaɪm/", "phr.", "準時", "The train left _____, exactly at the scheduled departure time.", "火車準時開出，正好是預定的發車時間。", "on time 強調符合排定時刻。in time 表示趕得及。", ["by chance", "in a hurry", "at last"], ["無意間", "匆忙地", "終於"]],
    ["next to", "/ˈnekst tə/", "prep.", "在……旁邊", "Save the seat _____ me so we can sit side by side.", "幫我留旁邊的座位，這樣我們就能坐在一起。", "next to 指緊鄰。near 只表示在附近。", ["behind", "across from", "far from"], ["在……後方", "在……正對面", "離……很遠"]],
    ["a little", "/ə ˈlɪtəl/", "det.", "一點（不可數）", "Add _____ milk, just a spoonful, to make the coffee less bitter.", "加一點牛奶，一匙就好，讓咖啡沒那麼苦。", "a little 接不可數名詞。a few 接可數複數。", ["a few", "many", "several"], ["幾個（可數）", "許多（可數）", "數個（可數）"]],
    ["a few", "/ə ˈfjuː/", "det.", "幾個（可數）", "There are _____ empty seats left in the back row, about three or four.", "後排還剩幾個空位，大概三、四個。", "a few 是少量但確實有。few 常有「少到不夠」的語氣。", ["a little", "much", "plenty of"], ["一點（不可數）", "許多（不可數）", "大量、綽綽有餘"]],
    ["be going to", "/bi ˈɡoʊɪŋ tə/", "pat.", "打算、即將", "They seem to _____ leave soon; their bags are already by the door.", "他們似乎快要出門了，行李都放在門邊了。", "be going to 後接原形動詞，也能表示根據現有跡象的預測。", ["be good at", "be afraid of", "be from"], ["擅長", "害怕", "來自"]],
    ["because of", "/bɪˈkɔːz əv/", "prep.", "由於……", "The game was canceled _____ the heavy rain.", "比賽因為下大雨取消了。", "because of 接名詞片語。because 接一個有主詞和動詞的子句。", ["because", "even though", "so that"], ["因為（接子句）", "即使", "以便"]],
  ]},
  { tier: 2, cefr: "B1", topic: "科技研發", rows: [
    ["spec", "/spek/", "n.", "規格", "The output voltage is within _____ even under a full load.", "即使在滿載時，輸出電壓仍在規格範圍內。", "spec 是 specification 的縮寫。within spec 常見於工程對話。", ["warranty", "budget", "reach"], ["保固", "預算", "可及範圍"]],
    ["troubleshoot", "/ˈtrʌbəlʃuːt/", "v.", "排查故障", "We'll _____ the startup issue by checking one part of the circuit at a time.", "我們會逐一檢查電路各部分，找出開機異常的原因。", "可直接說 troubleshoot a problem。過去式可用 troubleshot。", ["document", "ignore", "summarize"], ["記錄", "忽略", "摘要"]],
    ["prototype", "/ˈproʊtətaɪp/", "n.", "原型機；原型", "We built a _____ to test the design before starting mass production.", "正式量產前，我們先做了一台原型機來測試設計。", "a working prototype 指具備功能、能運作的原型。", ["sales forecast", "user manual", "production batch"], ["銷售預測", "使用手冊", "生產批次"]],
    ["output voltage", "/ˈaʊtpʊt ˌvoʊltɪdʒ/", "n.", "輸出電壓", "The label lists the _____ as 12 V DC and the maximum current as 5 A.", "標籤標示輸出電壓為直流 12 V，最大電流為 5 A。", "voltage 用伏特 V 表示，current 用安培 A 表示。", ["output current", "power rating", "input frequency"], ["輸出電流", "額定功率", "輸入頻率"]],
  ]},
  { tier: 2, cefr: "B2", topic: "科技研發", rows: [
    ["root cause", "/ˈruːt kɔːz/", "n.", "根本原因", "The failure was visible at the connector, but testing traced its _____ to a loose screw inside the unit.", "故障出現在接頭，但測試追查出根本原因是裝置裡的一顆螺絲鬆了。", "identify the root cause 是找出根因。symptom 是觀察到的症狀。", ["symptom", "workaround", "test limit"], ["症狀", "暫時解法", "測試上限"]],
    ["thermal test", "/ˈθɜːrməl test/", "n.", "熱測試", "The _____ tracks how hot the enclosure gets after an hour at full load.", "熱測試會追蹤外殼在滿載一小時後升到多高的溫度。", "thermal 指熱與溫度相關。a thermal test 常會記錄 temperature rise。", ["drop test", "continuity test", "visual inspection"], ["落摔測試", "導通測試", "目視檢查"]],
    ["workaround", "/ˈwɜːrkəraʊnd/", "n.", "暫行解法", "Restarting the unit is a _____ until we can release a permanent fix.", "在推出永久修正前，重啟裝置是暫行解法。", "a workaround for the issue 指暫時繞過問題的方法。", ["design flaw", "test failure", "permanent repair"], ["設計缺陷", "測試失敗", "永久修復"]],
    ["reproduce", "/ˌriːprəˈduːs/", "v.", "重現", "We could _____ the failure every time by repeating the same three steps.", "按照同樣三個步驟操作，每次都能重現故障。", "reproduce an issue 表示讓同一個問題再次發生。", ["prevent", "repair", "rule out"], ["預防", "修復", "排除可能性"]],
    ["wear out", "/ˌwer ˈaʊt/", "phr. v.", "磨損到不能用", "The plastic clips _____ after thousands of insertion cycles.", "插拔數千次後，塑膠卡扣會磨損失效。", "Parts wear out。也可以說 wear the clips out，表示把卡扣用到磨損。", ["heat up", "line up", "power on"], ["升溫", "對齊", "開機"]],
  ]},
  { tier: 2, cefr: "B1", topic: "日常口說", rows: [
    ["catch up", "/ˌkætʃ ˈʌp/", "phr. v.", "敘舊；聊近況", "Let's grab coffee and _____; I haven't heard what you've been doing since college.", "我們喝杯咖啡聊聊近況吧，大學畢業後我就沒聽說你最近在忙什麼。", "catch up with a friend 是聊近況。catch up on work 是補上落後的工作。", ["call it a day", "get in line", "take a rain check"], ["今天先到這裡", "排隊", "改約下次"]],
    ["take a rain check", "/ˌteɪk ə ˈreɪn tʃek/", "idiom", "這次先婉拒、改約下次", "Can I _____ on dinner? I'm free next Friday instead.", "晚餐可以改約嗎？我下星期五有空。", "take a rain check on something 表示想改天再接受邀請。", ["bring a friend", "split the bill", "book a table"], ["帶朋友一起來", "分攤帳單", "訂位"]],
    ["figure out", "/ˌfɪɡjər ˈaʊt/", "phr. v.", "想通；弄清楚", "I finally managed to _____ why the app kept closing.", "我終於弄清楚那個 App 為什麼一直關閉。", "可以接疑問詞子句，如 figure out what went wrong。", ["put off", "turn down", "hand over"], ["延後", "拒絕；調低", "移交"]],
    ["give me a heads-up", "/ˌɡɪv mi ə ˈhedz ʌp/", "idiom", "事先知會我", "Could you _____ before you drop by, so I can make sure I'm home?", "你過來前能先跟我說一聲嗎？這樣我才能確定自己在家。", "heads-up 作名詞有連字號，指事先提醒或知會。", ["give me a hand", "give me a break", "keep me company"], ["幫我一把", "讓我喘口氣", "陪我"]],
  ]},
  { tier: 2, cefr: "B2", topic: "日常口說", rows: [
    ["bring up", "/ˌbrɪŋ ˈʌp/", "phr. v.", "提起（話題）", "I didn't want to _____ the rent increase during her birthday dinner.", "我不想在她的生日晚餐上提起房租上漲的事。", "bring up a topic 是主動提起話題。bring it up 要把 it 放中間。", ["agree to", "pay for", "benefit from"], ["同意接受", "支付", "受益於"]],
    ["no hard feelings", "/ˌnoʊ hɑːrd ˈfiːlɪŋz/", "idiom", "沒有芥蒂", "I understand why you chose another team. _____—we're still friends.", "我懂你為什麼選另一隊。沒有芥蒂，我們還是朋友。", "在拒絕或爭議後使用，可緩和關係。feelings 在這個片語用複數。", ["good riddance", "over my dead body", "that's the last straw"], ["走了正好", "我絕不答應", "這下我再也受不了了"]],
    ["run into", "/ˌrʌn ˈɪntuː/", "phr. v.", "巧遇", "I sometimes _____ my old coach at the market, though we never plan it.", "我有時會在市場巧遇以前的教練，從來不是約好的。", "run into someone 是巧遇。run into trouble 則是遇到麻煩。", ["call on", "check on", "make plans with"], ["登門拜訪", "關心近況", "和……約計畫"]],
    ["put someone on the spot", "/ˌpʊt sʌmwʌn ɑːn ðə ˈspɑːt/", "idiom", "讓某人當場為難", "Asking a guest to give an unplanned speech can _____.", "臨時請賓客致詞，可能讓人當場為難。", "on the spot 在這裡暗指當場被逼著反應或回答。", ["break the ice", "lighten the mood", "give someone space"], ["打破僵局", "緩和氣氛", "給某人空間"]],
  ]},
  { tier: 2, cefr: "B1", topic: "健身生活", rows: [
    ["rep", "/rep/", "n.", "一次反覆動作", "Lower the bar fully before starting the next _____.", "開始下一下動作前，要先把槓鈴降到底。", "rep 是 repetition 的縮寫。a set of ten reps 是一組十下。", ["set break", "training block", "rest day"], ["組間休息", "訓練週期區段", "休息日"]],
    ["meal prep", "/ˈmiːl prep/", "n.", "備餐", "Sunday _____ saves time because I cook five lunches in one go.", "星期日備餐可以省時間，因為我一次煮好五份午餐。", "meal prep 常指提前大量準備，像是 prep meals for the week。", ["food delivery", "grocery delivery", "meal break"], ["美食外送", "生鮮雜貨配送", "用餐休息"]],
    ["heart rate", "/ˈhɑːrt reɪt/", "n.", "心率", "My watch recorded a _____ of 150 beats per minute during the climb.", "上坡時，我的手錶記錄到每分鐘 150 下的心率。", "heart rate 用 beats per minute (bpm)。blood pressure 用 mmHg。", ["blood pressure", "running pace", "body temperature"], ["血壓", "跑步配速", "體溫"]],
    ["pace yourself", "/ˌpeɪs jərˈself/", "phr.", "掌握節奏、保留體力", "You need to _____ during the first half so you have energy to finish the race.", "前半程要掌握節奏、保留體力，這樣才有力氣跑完。", "pace yourself 也能用在工作或讀書，提醒自己別一開始就耗盡精力。", ["push harder", "sprint early", "skip your warm-up"], ["更加用力", "提早衝刺", "略過暖身"]],
  ]},
  { tier: 2, cefr: "B2", topic: "健身生活", rows: [
    ["strength training", "/ˈstreŋθ ˌtreɪnɪŋ/", "n.", "肌力訓練", "She's adding _____ with dumbbells to get stronger for hill climbs.", "她加入用啞鈴做的肌力訓練，提升爬坡需要的力量。", "strength training 強調增強肌力。resistance training 強調使用阻力。", ["balance testing", "long-distance running", "breathing practice"], ["平衡能力測試", "長距離跑步", "呼吸練習"]],
    ["calorie deficit", "/ˈkæləri ˌdefəsɪt/", "n.", "熱量赤字", "Using more energy than you take in creates a _____.", "消耗的能量多於攝取的能量，就會形成熱量赤字。", "缺口是 deficit，多出的量是 surplus，記得比較攝取與消耗。", ["calorie surplus", "protein target", "recovery plan"], ["熱量盈餘", "蛋白質攝取目標", "恢復計畫"]],
    ["range of motion", "/ˌreɪndʒ əv ˈmoʊʃən/", "n.", "關節活動範圍", "The therapist measured how far I could bend and straighten my knee to assess its _____.", "治療師測量我的膝蓋能彎曲和伸直多少，以評估活動範圍。", "常用 full range of motion 指完整的關節活動範圍。", ["resting heart rate", "power output", "daily step count"], ["靜息心率", "功率輸出", "每日步數"]],
    ["recover from", "/rɪˈkʌvər frəm/", "phr. v.", "從……恢復", "I need a couple of easy days to _____ that long race.", "那場長跑後，我需要放輕鬆幾天才能恢復。", "recover from 後接造成疲勞或傷害的事件。recover lost time 則指追回失去的時間。", ["train for", "warm up for", "sign up for"], ["為……訓練", "為……暖身", "報名……"]],
  ]},
  { tier: 2, cefr: "B1", topic: "商務旅遊", rows: [
    ["follow up", "/ˌfɑːloʊ ˈʌp/", "phr. v.", "跟進", "I'll _____ on yesterday's email if the supplier hasn't replied by noon.", "如果供應商中午前沒回覆，我會跟進昨天的郵件。", "follow up on an issue，或 follow up with a person。名詞可寫 follow-up。", ["put off", "step down", "move in"], ["延後", "卸任", "搬入"]],
    ["layover", "/ˈleɪoʊvər/", "n.", "轉機候機時間", "We have a three-hour _____ in Seoul between our flights.", "我們兩班飛機之間要在首爾等三個小時轉機。", "a layover in a city 指在某城市等待下一段航班。", ["boarding call", "direct flight", "seat upgrade"], ["登機廣播", "直飛航班", "座位升等"]],
    ["invoice", "/ˈɪnvɔɪs/", "n.", "請款單；商業發票", "The supplier sent an _____ showing the amount due and the payment deadline.", "供應商寄來請款單，上面列了應付金額和付款期限。", "invoice 通常列應付金額。receipt 則證明款項已付。", ["receipt", "packing list", "shipping label"], ["收據", "裝箱明細", "寄件標籤"]],
    ["sold out", "/ˌsoʊld ˈaʊt/", "phr.", "售罄", "The black version is _____; every unit was bought during the sale.", "黑色款售罄了，特賣期間每一件都賣掉了。", "The item is sold out 指商品售完。We sold out of it 表示我們把它賣光了。", ["back in stock", "still available", "on display"], ["重新到貨", "仍可購買", "展示中"]],
  ]},
  { tier: 2, cefr: "B2", topic: "商務旅遊", rows: [
    ["lead time", "/ˈliːd taɪm/", "n.", "交付前所需時間", "The supplier's six-week _____ runs from order confirmation to delivery.", "供應商的交付前置時間是六週，從確認訂單算到交貨。", "lead 讀 /liːd/。談 lead time 時可說清楚起訖點。", ["payment term", "return window", "warranty period"], ["付款條件", "退貨期限", "保固期間"]],
    ["waive the fee", "/ˌweɪv ðə ˈfiː/", "phr.", "免除費用", "Could you _____ since the cancellation was caused by the airline?", "既然取消是航空公司造成的，能免除這筆費用嗎？", "waive 是放棄收取或執行。refund 則表示退回已支付的款項。", ["raise the fee", "charge extra", "keep the deposit"], ["調高費用", "額外收費", "保留訂金"]],
    ["bulk order", "/ˈbʌlk ˌɔːrdər/", "n.", "大宗訂單", "We got a lower unit price by placing a _____ for five hundred units.", "我們下了五百件的大宗訂單，因而拿到較低的單價。", "place a bulk order 是下大量訂單。buy in bulk 是大量採購。", ["sample request", "return request", "price inquiry"], ["樣品申請", "退貨申請", "價格詢問"]],
    ["carry-on allowance", "/ˈkæri ɑːn əˌlaʊəns/", "n.", "手提行李額度", "The airline's _____ limits cabin baggage to one small suitcase.", "航空公司的手提行李額度限制只能帶一個小行李箱進客艙。", "carry-on 指帶上機的手提行李。checked baggage 是托運行李。", ["seat assignment", "checked baggage fee", "transfer window"], ["座位安排", "托運行李費", "轉乘時間"]],
  ]},
  { tier: 2, cefr: "B2", topic: "文法片語", rows: [
    ["responsible for", "/rɪˈspɑːnsəbəl fər/", "phr.", "負責……", "Mina is _____ approving refunds; the store has given her that duty.", "Mina 負責核准退款，店家把這項職責交給了她。", "responsible for 接職責或造成的結果。responsible to 可接監督自己的主管。", ["aware of", "opposed to", "excluded from"], ["知道……", "反對……", "被排除於……之外"]],
    ["look forward to", "/lʊk ˈfɔːrwərd tə/", "phr. v.", "期待……", "We _____ seeing you at the trade show next month.", "我們期待下個月在商展上見到你。", "這裡的 to 是介系詞，後接名詞或 V-ing。", ["hope to", "aim to", "plan to"], ["希望做……", "以做……為目標", "計畫做……"]],
    ["used to", "/ˈjuːst tə/", "pat.", "過去常常……", "I _____ bike to work every day, but now I usually take the train.", "我以前每天騎自行車上班，但現在通常搭火車。", "used to + 原形動詞談過去的習慣。be used to + V-ing 是習慣做某事。", ["am used to", "look forward to", "am in charge of"], ["習慣於……", "期待……", "負責……"]],
    ["despite", "/dɪˈspaɪt/", "prep.", "儘管……", "The unit kept running _____ the unusually high temperature.", "儘管溫度異常偏高，裝置仍持續運作。", "despite 後接名詞、代名詞或 V-ing。需要接子句時可用 despite the fact that。", ["because of", "in response to", "thanks to"], ["因為……", "因應……", "多虧……"]],
    ["unless", "/ənˈles/", "conj.", "除非……", "The refund won't go through _____ you enter the correct order number.", "除非你輸入正確的訂單編號，否則退款不會成功。", "unless 相當於 if ... not。談未來條件時，從句一般用現在式。", ["as soon as", "so that", "even after"], ["一……就……", "以便……", "即便……之後"]],
    ["end up", "/ˌend ˈʌp/", "phr. v.", "最後結果是……", "If we miss the last train, we'll _____ taking a taxi home.", "如果錯過末班車，我們最後就得搭計程車回家。", "end up 可接 V-ing 或地點，如 end up in a different hotel。", ["set out", "plan on not", "look into"], ["著手；出發", "打算不……", "調查"]],
    ["be about to", "/bi əˈbaʊt tə/", "pat.", "正要……", "The cashier may _____ close the register; we should ask now.", "收銀員可能正要關閉收銀機，我們得現在就問。", "實際造句會變化 be 動詞，例如 The train is about to leave。", ["be used to", "be in favor of", "be tired of"], ["習慣於……", "支持……", "對……感到厭倦"]],
    ["by the time", "/baɪ ðə ˈtaɪm/", "conj.", "等到某時已經……", "We had already packed every order _____ the carrier arrived.", "等物流業者抵達時，我們已經把每筆訂單都打包好了。", "用 by the time 當時間界線。談過去先發生的動作常搭配過去完成式。", ["as long as", "provided that", "in case"], ["只要", "前提是", "以防萬一"]],
    ["rather than", "/ˈræðər ðæn/", "conj.", "而非……", "We chose to repair the board _____ replace the whole unit.", "我們選擇維修電路板，而不是更換整台裝置。", "比較兩個選項時，注意前後結構平行，例如 to repair ... rather than replace ..。", ["as soon as", "even though", "because of"], ["一……就……", "即使", "由於……"]],
  ]},
  { tier: 3, cefr: "B2", topic: "科技研發", rows: [
    ["derating", "/diːˈreɪtɪŋ/", "n.", "降額使用", "The datasheet calls for _____ above 50 °C, so the module must deliver less than its rated power.", "資料表要求在 50 °C 以上降額使用，因此模組的輸出功率必須低於額定值。", "derating curves 顯示溫度等條件與允許負載的關係。", ["calibration", "isolation", "shielding"], ["校正", "隔離", "屏蔽"]],
    ["inrush current", "/ˈɪnrʌʃ ˌkɜːrənt/", "n.", "突入電流", "The input capacitors draw a brief _____ as they charge at power-on.", "電源開啟時，輸入電容充電會吸取短暫的突入電流。", "inrush current 指啟動瞬間的浪湧，和 steady-state current 穩態電流不同。", ["leakage current", "quiescent current", "rated current"], ["漏電流", "靜態電流", "額定電流"]],
    ["load transient", "/ˈloʊd ˌtrænziənt/", "n.", "負載暫態", "A sudden step from 2 A to 8 A created a _____ that briefly pulled the output below its target.", "負載從 2 A 突升至 8 A，引發負載暫態，使輸出短暫低於目標值。", "load transient 指突變事件。transient response 指電路對事件的反應。", ["steady-state ripple", "slow thermal drift", "fixed voltage offset"], ["穩態漣波", "緩慢熱漂移", "固定電壓偏移"]],
    ["intermittent", "/ˌɪntərˈmɪtənt/", "adj.", "間歇出現的", "The reset is _____: the unit may run for hours before failing and then recover on its own.", "重啟問題是間歇性的，裝置可能運轉數小時才故障，之後又自行恢復。", "intermittent fault 會時有時無。persistent fault 會持續存在。", ["persistent", "permanent", "continuous"], ["持續存在的", "永久性的", "連續不斷的"]],
  ]},
  { tier: 3, cefr: "C1", topic: "科技研發", rows: [
    ["characterize", "/ˈkærəktəraɪz/", "v.", "量測並描述特性", "We need to _____ the regulator by recording efficiency across the full load range.", "我們需要記錄全負載範圍的效率，以量測並描述穩壓器的特性。", "characterize a device 通常要建立多個條件下的特性資料。", ["certify", "replace", "assemble"], ["認證", "替換", "組裝"]],
    ["component tolerance", "/kəmˈpoʊnənt ˌtɑːlərəns/", "n.", "元件容差", "The resistor's _____ tells us how far its actual resistance may differ from its nominal value.", "電阻的元件容差表示實際阻值與標稱值最多可能差多少。", "tolerance 常以百分比或絕對值表示。nominal 指標稱值。", ["temperature rating", "failure rate", "power dissipation"], ["溫度額定值", "故障率", "功率耗散"]],
    ["rule out", "/ˌruːl ˈaʊt/", "phr. v.", "排除（可能原因）", "Repeat the test with a known-good probe to _____ a faulty probe as the cause.", "換上確認正常的探棒重做測試，以排除探棒故障這個原因。", "rule out a possibility 是排除一種可能性。用代名詞時說 rule it out。", ["account for", "zero in on", "make up for"], ["解釋……的原因", "鎖定", "補償"]],
    ["isolate the fault", "/ˌaɪsəleɪt ðə ˈfɔːlt/", "phr.", "定位故障點", "We disabled one subsystem at a time to _____ before replacing any parts.", "更換零件前，我們逐一停用子系統以定位故障點。", "isolate the fault 強調縮小範圍到出問題的部位或條件。", ["clear the backlog", "repeat the symptom", "meet the deadline"], ["清理積壓工作", "重現症狀", "趕上期限"]],
    ["design margin", "/dɪˈzaɪn ˌmɑːrdʒɪn/", "n.", "設計餘裕", "The capacitor is rated well above its highest expected voltage, giving us some _____.", "電容的額定電壓遠高於預期最高電壓，提供了一些設計餘裕。", "allow for design margin 表示在規格極限和實際條件之間保留餘裕。", ["process drift", "measurement error", "assembly overhead"], ["製程漂移", "量測誤差", "組裝間接成本"]],
  ]},
  { tier: 3, cefr: "B2", topic: "日常口說", rows: [
    ["read the room", "/ˌriːd ðə ˈruːm/", "idiom", "看懂場合氣氛", "Before making that joke, _____ and see whether anyone is in the mood for it.", "講那個笑話前先看看現場氣氛，想想大家有沒有心情聽。", "read the room 是根據大家的表情和反應調整自己的說法。", ["change the subject", "steal the show", "break a promise"], ["轉移話題", "搶盡風頭", "違背承諾"]],
    ["sleep on it", "/ˌsliːp ɑːn ˈɪt/", "idiom", "過一晚再決定", "Don't sign tonight if you're unsure. _____ and decide in the morning.", "如果你還不確定，今晚先別簽，睡一晚明早再決定。", "sleep on it 常用來替重要決定爭取一晚的思考時間。", ["go with your gut", "seal the deal", "make up your mind now"], ["依直覺行事", "敲定交易", "現在就下決心"]],
    ["rub someone the wrong way", "/ˌrʌb sʌmwʌn ðə ˌrɔːŋ ˈweɪ/", "idiom", "惹人反感", "Even a well-meant comment can _____ if it sounds patronizing.", "即使出於善意，話說得居高臨下也可能惹人反感。", "主詞通常是某人或其行為，例如 His tone rubbed me the wrong way。", ["win someone over", "put someone at ease", "cut someone some slack"], ["贏得某人好感", "讓某人放鬆", "對某人寬容一點"]],
    ["hold that thought", "/ˌhoʊld ðæt ˈθɔːt/", "phr.", "先保留這個想法，等會再說", "Could you _____ while I answer the door? I want to hear the rest.", "我去開門，你能等一下再繼續說嗎？我想聽完。", "簡短暫停對話時說 hold that thought，表示稍後還想接著聽。", ["drop the subject", "keep it to yourself", "get to the point"], ["停止談這個話題", "自己知道就好", "講重點"]],
  ]},
  { tier: 3, cefr: "C1", topic: "日常口說", rows: [
    ["take it in stride", "/ˌteɪk ɪt ɪn ˈstraɪd/", "idiom", "從容應對", "When the venue changed at the last minute, she managed to _____ and calmly told everyone.", "場地臨時變更時，她從容應對，冷靜地通知了大家。", "take something in stride 表示碰到不順時處理得從容。", ["take it personally", "jump to conclusions", "lose her cool"], ["放在心上；覺得被針對", "妄下結論", "失去冷靜"]],
    ["double down", "/ˌdʌbəl ˈdaʊn/", "phr. v.", "更堅持原來的做法或立場", "After being challenged on the claim, he chose to _____ and repeated it even more forcefully.", "那個說法受到質疑後，他更堅持原立場，用更強硬的語氣重申。", "double down on a decision 表示投入更多或更堅持，語氣可正可負。", ["walk it back", "back off", "give in"], ["收回或淡化原說法", "退讓", "屈服"]],
    ["talk past each other", "/ˌtɔːk pæst iːtʃ ˈʌðər/", "idiom", "各說各話", "We keep hearing different meanings in the same word, so we tend to _____.", "我們一直把同一個字理解成不同意思，所以常常各說各話。", "雙方有在交談，但彼此沒有回應到對方真正的論點。", ["meet halfway", "see eye to eye", "find common ground"], ["各退一步", "看法一致", "找到共識"]],
    ["take with a grain of salt", "/ˌteɪk wɪð ə ˌɡreɪn əv ˈsɔːlt/", "idiom", "對……保留態度", "That unsigned online review is something I'd _____ until we hear from someone who was there.", "在聽到在場人士的說法前，我對那則沒署名的網路評論會持保留態度。", "受詞可放在 take 後，如 take it with a grain of salt。英式也常用 a pinch of salt。", ["take at face value", "take as a compliment", "take as a given"], ["照字面全盤接受", "當成稱讚", "視為理所當然"]],
  ]},
  { tier: 3, cefr: "B2", topic: "健身生活", rows: [
    ["training volume", "/ˈtreɪnɪŋ ˌvɑːljuːm/", "n.", "訓練量", "I reduced my weekly _____ by cutting the number of hard sets from eighteen to twelve.", "我把高強度組數從十八組減到十二組，降低每週訓練量。", "肌力訓練可用組數等方式計算 volume，應說明自己的計量方式。", ["peak intensity", "resting metabolism", "recovery time"], ["最高強度", "靜息代謝", "恢復時間"]],
    ["progressive overload", "/prəˌɡresɪv ˈoʊvərloʊd/", "n.", "漸進式超負荷", "Adding a rep whenever the current workload becomes manageable is one way to apply _____.", "當目前訓練量可以應付時多做一下，是運用漸進式超負荷的一種方式。", "progressive 指逐步增加。overload 也可透過重量或組數來提高。", ["active recovery", "static stretching", "pace control"], ["主動恢復", "靜態伸展", "配速控制"]],
    ["plateau", "/plæˈtoʊ/", "n.", "停滯期", "After months of improvement, my mile time hit a _____ and stayed unchanged for six weeks.", "跑了一英里的成績進步幾個月後進入停滯期，連續六週沒有變化。", "hit a plateau 指進展停滯。plateau 也可作動詞。", ["breakthrough", "personal record", "sudden drop"], ["突破", "個人紀錄", "突然下滑"]],
    ["active recovery", "/ˌæktɪv rɪˈkʌvəri/", "n.", "主動恢復", "On the day after the race, I took an easy walk for _____.", "比賽隔天我輕鬆散步，做主動恢復。", "active recovery 指透過低強度活動恢復，如輕鬆散步或單車。", ["maximal effort", "complete rest", "interval training"], ["最大努力", "完全休息", "間歇訓練"]],
  ]},
  { tier: 3, cefr: "C1", topic: "健身生活", rows: [
    ["eccentric phase", "/ɪkˈsentrɪk feɪz/", "n.", "離心階段", "As the working biceps lengthen while you lower the dumbbell, you're in the _____ of the curl.", "彎舉時，啞鈴下降且用力中的二頭肌被拉長，這就是離心階段。", "eccentric 指肌肉出力同時拉長。concentric 指出力同時縮短。", ["concentric phase", "rest interval", "isometric hold"], ["向心階段", "休息間隔", "等長停留"]],
    ["rate of perceived exertion", "/ˌreɪt əv pərˌsiːvd ɪɡˈzɜːrʃən/", "n.", "自覺用力程度", "We recorded her _____ by asking how hard the final set felt on a scale of one to ten.", "我們詢問她最後一組有多吃力，請她用一到十分回報自覺用力程度。", "常寫成 RPE。知道使用哪一套量表後，再解讀分數。", ["heart rate variability", "estimated aerobic capacity", "total time under tension"], ["心率變異度", "估計有氧能力", "總受力時間"]],
    ["taper", "/ˈteɪpər/", "v.", "賽前逐步減量", "Many marathon runners _____ their training volume in the final weeks so they arrive fresh on race day.", "許多馬拉松跑者會在最後幾週逐步降低訓練量，以充沛狀態迎接比賽。", "taper training volume 表示競賽前逐步降低訓練量。也可作名詞。", ["front-load", "ramp up", "maintain"], ["把訓練集中在前段", "提高", "維持"]],
    ["adherence", "/ədˈhɪrəns/", "n.", "遵循程度；持續執行度", "We tracked _____ by comparing the sessions she completed with the sessions the program called for.", "我們比較她實際完成的課表堂數與原先規定的堂數，以追蹤執行度。", "adherence to a program 指一段時間內遵照計畫的程度。", ["exertion", "mobility", "muscle fatigue"], ["用力程度", "活動能力", "肌肉疲勞"]],
  ]},
  { tier: 3, cefr: "B2", topic: "商務旅遊", rows: [
    ["back order", "/ˈbæk ˌɔːrdər/", "n.", "待補貨的訂單", "We placed a _____ for the out-of-stock item so it would ship after the next restock.", "我們先訂了缺貨商品，等下次補貨後再出貨。", "on back order 表示已下單，但要等補貨才能履行。", ["standing order", "return authorization", "delivery receipt"], ["常設訂單", "退貨授權", "送達收據"]],
    ["itemized quote", "/ˈaɪtəmaɪzd kwoʊt/", "n.", "逐項列價的報價單", "Send an _____ before we approve the job so we can see parts, labor, and shipping priced separately.", "核准工作前請寄一份逐項報價單，讓我們能分別查看零件、工資和運費。", "itemized 強調逐項列出，quote 是報價。lump-sum quote 只列總額。", ["lump-sum quote", "proof of delivery", "tax return"], ["總額報價單", "送達證明", "報稅申報書"]],
    ["flag a discrepancy", "/ˌflæɡ ə dɪˈskrepənsi/", "phr.", "標出一處差異", "When the invoice and purchase order show different quantities, _____ before approving payment.", "發票和採購單的數量不一致時，請先標出差異再核准付款。", "flag 在職場可作動詞，指提醒別人注意問題。", ["confirm a match", "close the case", "release payment"], ["確認一致", "結案", "撥款"]],
    ["contingency plan", "/kənˈtɪndʒənsi plæn/", "n.", "應變計畫", "Our _____ is to use a second carrier if the port closes this week.", "若港口本週關閉，我們的應變計畫是改用第二家物流商。", "重點是備用措施，可以說 have a contingency plan for a delay。", ["sales target", "project scope", "cost estimate"], ["銷售目標", "專案範圍", "成本估算"]],
  ]},
  { tier: 3, cefr: "C1", topic: "商務旅遊", rows: [
    ["negotiate terms", "/nɪˌɡoʊʃieɪt ˈtɜːrmz/", "phr.", "協商條款", "Before we sign, we'll _____ with the distributor on territory, payment, and returns.", "簽約前，我們會跟經銷商協商銷售區域、付款與退貨條款。", "terms 指合約條件，如 payment terms。terms 不限於價格。", ["submit expenses", "reconcile accounts", "clear customs"], ["申報費用", "核對帳目", "通過海關"]],
    ["bottleneck", "/ˈbɑːtəlnek/", "n.", "限制流程的瓶頸", "Packing is the _____ because it can process fewer orders per hour than any other step.", "包裝是瓶頸，因為它每小時能處理的訂單比其他步驟都少。", "remove a bottleneck 或 address a bottleneck 指處理限制產出的環節。", ["fallback", "buffer", "milestone"], ["備用方案", "緩衝", "里程碑"]],
    ["concession", "/kənˈseʃən/", "n.", "讓步", "They offered free shipping as a _____ after we refused the higher unit price.", "我們拒絕更高的單價後，他們提出免運作為讓步。", "make a concession 常指談判中退讓一部分條件。", ["penalty", "disclaimer", "counterclaim"], ["罰則", "免責聲明", "反訴；反主張"]],
    ["customs clearance", "/ˈkʌstəmz ˌklɪrəns/", "n.", "清關", "The broker submitted import documents and paid the duty to complete _____.", "報關行提交進口文件並繳納關稅，以完成清關。", "clear customs 是動詞說法。customs 作海關時常保留 s。", ["order fulfillment", "freight booking", "stock reconciliation"], ["訂單履行", "貨運訂艙", "庫存核對"]],
  ]},
  { tier: 3, cefr: "C1", topic: "文法片語", rows: [
    ["subject to", "/ˈsʌbdʒɪkt tə/", "phr.", "須經……；取決於……", "The refund is _____ approval by the original payment provider.", "退款須經原付款服務商核准。", "常見 subject to approval。subject 在這個片語重音放第一音節。", ["exempt from", "unrelated to", "issued without"], ["免於……", "與……無關", "未經……就發出"]],
    ["in light of", "/ɪn ˈlaɪt əv/", "prep.", "考量到……", "We revised the launch date _____ the newly confirmed delays.", "考量到剛確認的延誤，我們修改了上市日期。", "in light of 常見於需要交代決策依據的訊息。後接名詞片語。", ["in place of", "on behalf of", "in exchange for"], ["代替……", "代表……", "交換……"]],
    ["account for", "/əˈkaʊnt fər/", "phr. v.", "占（某個比例）", "Returns _____ about a tenth of our shipping costs.", "退貨約占我們運費的十分之一。", "account for 可指構成某部分，像是 account for 10%，也能指解釋原因。", ["fall short of", "break even with", "hedge against"], ["未達……", "與……達到收支平衡", "對沖……風險"]],
    ["not until", "/ˌnɑːt ənˈtɪl/", "pat.", "直到……才……", "It was _____ we repeated the trial that the error became obvious.", "直到我們重做試驗，錯誤才變得明顯。", "It was not until … that … 是強調句。Not until 放句首時，主要子句倒裝。", ["as long as", "even though", "so that"], ["只要", "即使", "以便"]],
    ["would rather", "/wʊd ˈræðər/", "pat.", "寧可……", "I'd prefer to wait, so I _____ ship tomorrow than send an untested unit today.", "我比較想等一下，所以寧可明天出貨，也不想今天送出未測試的裝置。", "同一主詞時，would rather 後接原形動詞。I’d rather you waited 則換成另一主詞。", ["would prefer to", "am willing to", "had better"], ["比較想要……", "願意……", "最好……"]],
    ["whether or not", "/ˈweðər ɔːr nɑːt/", "conj.", "無論是否……", "We'll send the full report _____ the client renews the contract.", "無論客戶是否續約，我們都會寄出完整報告。", "表示結果不受條件影響時可用 whether or not。也有 whether A or not 的寫法。", ["only if", "provided that", "as soon as"], ["只有在……才", "前提是", "一……就……"]],
    ["so as to", "/ˌsoʊ æz tə/", "phr.", "為了……（表目的）", "We staggered the start times _____ avoid overloading the test bench.", "我們錯開啟動時間，以避免測試台超載。", "so as to 接原形動詞。否定是 so as not to。", ["even though", "given that", "as opposed to"], ["即使", "鑑於", "與……相對"]],
    ["put up with", "/ˌpʊt ˈʌp wɪð/", "phr. v.", "忍受……", "I can _____ a little noise, but that constant alarm is unbearable.", "一點噪音我還能忍受，但一直響的警報真的受不了。", "put up with 是不可拆的片語，說 put up with it。", ["cut down on", "get rid of", "come up with"], ["減少……", "去除……", "想出……"]],
    ["be bound to", "/bi ˈbaʊnd tə/", "pat.", "必然會……", "If the connector stayed loose, the error would _____ recur eventually.", "如果接頭一直是鬆的，這個錯誤遲早一定會再發生。", "be bound to happen 是一定會發生。bound for Taipei 則表示前往台北。", ["be reluctant to", "be eligible to", "be free to"], ["不情願做……", "有資格做……", "可自由做……"]],
  ]},
  { tier: 4, cefr: "C1", topic: "科技研發", rows: [
    ["hypothesis", "/haɪˈpɑːθəsɪs/", "n.", "可檢驗的假說", "We tested the _____ that a voltage dip triggered the reset by varying the depth of the dip.", "我們改變電壓驟降的幅度，以檢驗重置是否由電壓驟降觸發的假說。", "hypothesis 的複數是 hypotheses。可用 test a hypothesis that …。", ["regulation", "requirement", "conclusion"], ["規範", "需求條件", "結論"]],
    ["field failure", "/ˈfiːld ˌfeɪljər/", "n.", "實際使用環境中的故障", "The first _____ was reported by a customer operating the unit at their factory.", "第一起現場故障是由在自家工廠使用裝置的客戶通報的。", "field 在可靠度語境指產品的實際部署環境。", ["bench anomaly", "factory acceptance test", "simulation artifact"], ["測試台上的異常", "工廠驗收測試", "模擬引入的假象"]],
    ["corroborate", "/kəˈrɑːbəreɪt/", "v.", "以獨立證據佐證", "An independent measurement helped _____ the technician's account of the spike.", "另一項獨立量測佐證了技術人員對突波的描述。", "corroborate a finding 強調從另一來源獲得支持證據。", ["refute", "supersede", "retract"], ["反駁", "取代", "撤回"]],
    ["failure mechanism", "/ˈfeɪljər ˌmekənɪzəm/", "n.", "失效機制", "Microscopy revealed the _____: repeated thermal expansion had slowly cracked the solder joint.", "顯微觀察揭示了失效機制：反覆熱膨脹逐漸使焊點裂開。", "mechanism 關心故障如何形成。failure mode 是故障表現。", ["acceptance threshold", "service interval", "failure rate"], ["驗收門檻", "保養間隔", "故障率"]],
  ]},
  { tier: 4, cefr: "C2", topic: "科技研發", rows: [
    ["metrological traceability", "/ˌmetrəˈlɑːdʒɪkəl ˌtreɪsəˈbɪləti/", "n.", "量測追溯性", "The lab established _____ through an unbroken chain of documented calibrations, each with stated uncertainty.", "實驗室透過連續且有文件記錄的校正鏈建立量測追溯性，每環都標示不確定度。", "traceability 強調量測結果可透過校正鏈連結至參考標準。", ["test repeatability", "trace resolution", "inspection throughput"], ["測試重複性", "軌跡解析度", "檢驗吞吐量"]],
    ["tolerance stack-up", "/ˈtɑːlərəns ˌstæk ʌp/", "n.", "公差累積", "A worst-case _____ showed that several small dimensional variations could eliminate the assembly gap.", "最壞情況的公差累積分析顯示，多個細微尺寸差異可能吃掉整個組裝間隙。", "用 tolerance stack-up analysis 評估多個尺寸偏差對組裝的合併影響。", ["thermal runaway", "process qualification", "voltage derating"], ["熱失控", "製程資格驗證", "電壓降額"]],
    ["parametric drift", "/ˌpærəˈmetrɪk drɪft/", "n.", "參數隨時間或條件漂移", "The gradual shift in reference voltage during the aging test is evidence of _____.", "老化測試期間參考電壓逐步偏移，是參數漂移的證據。", "漂移著重逐漸改變，可用 long-term drift 或 drift with temperature。", ["common-mode rejection", "step response", "random jitter"], ["共模抑制", "階躍響應", "隨機抖動"]],
    ["accelerated life testing", "/əkˌseləreɪtɪd ˈlaɪf ˌtestɪŋ/", "n.", "加速壽命試驗", "The team used _____ at elevated temperatures to study how the parts would age under normal conditions.", "團隊以升高溫度的加速壽命試驗，研究零件在正常條件下會如何老化。", "解讀加速試驗時，要確認高應力下仍是關心的失效機制。", ["routine incoming inspection", "acceptance sampling", "end-of-line screening"], ["例行進料檢驗", "驗收抽樣", "產線末端篩檢"]],
    ["deconvolve", "/ˌdiːkənˈvɑːlv/", "v.", "以反卷積分離訊號", "We can _____ the measured pulse with the known instrument response to estimate the original waveform.", "可利用已知的儀器響應對量測脈波做反卷積，估計原始波形。", "deconvolve 強調反推卷積前的成分，常見於訊號處理語境。", ["digitize", "attenuate", "downsample"], ["數位化", "衰減", "降採樣"]],
  ]},
  { tier: 4, cefr: "C1", topic: "日常口說", rows: [
    ["that's a stretch", "/ˌðæts ə ˈstretʃ/", "idiom", "那有點牽強", "You can say “_____” if someone draws a huge conclusion from one small clue.", "如果有人從一個小線索就推導出重大結論，可以說「那有點牽強」。", "a stretch 在此指證據不夠卻推得太遠。語氣比直接說 that's wrong 委婉。", ["that's a relief", "that's a given", "that's a fair point"], ["那就放心了", "那是理所當然的", "那倒也是"]],
    ["make light of", "/ˌmeɪk ˈlaɪt əv/", "idiom", "把嚴肅的事輕描淡寫", "Please don't _____ her concerns by laughing them off in front of everyone.", "請別當眾一笑置之，把她的疑慮輕描淡寫帶過。", "make light of 常帶有批評語氣，暗示沒有把重要的事當回事。", ["take seriously", "dwell on", "make amends for"], ["認真看待", "一直想著", "為……做彌補"]],
    ["walk back", "/ˌwɔːk ˈbæk/", "phr. v.", "收回或淡化先前說法", "The host had to _____ his accusation after seeing the full recording.", "主持人看了完整錄影後，不得不收回先前的指控。", "walk back a remark 表示事後撤回或弱化自己原先講的話。", ["stand by", "reiterate", "substantiate"], ["堅持支持", "重申", "證實"]],
    ["beat around the bush", "/ˌbiːt əˌraʊnd ðə ˈbʊʃ/", "idiom", "拐彎抹角", "Don't _____; just tell me why you canceled.", "別拐彎抹角，直接告訴我你為什麼取消。", "常聽到 Stop beating around the bush.，提醒對方直接說重點。", ["spell it out", "level with me", "cut to the chase"], ["把它講清楚", "對我坦白", "直奔重點"]],
  ]},
  { tier: 4, cefr: "C2", topic: "日常口說", rows: [
    ["take umbrage", "/ˌteɪk ˈʌmbrɪdʒ/", "idiom", "感到被冒犯", "She tends to _____ at comments that question her motives, even if they're meant kindly.", "即使對方出於善意，她容易被質疑自己動機的話冒犯。", "take umbrage at 略正式，口語也可能故意用來製造幽默效果。", ["take pity", "take comfort", "take pride"], ["同情", "感到安慰", "感到自豪"]],
    ["damn with faint praise", "/ˌdæm wɪð ˌfeɪnt ˈpreɪz/", "idiom", "用不熱誠的稱讚暗示批評", "Calling a brilliant performance merely ‘fine’ can _____ when everyone expects genuine enthusiasm.", "如果大家期待真心的熱情，把一場精彩表演只說成「還行」，可能等於藉勉強的稱讚暗示批評。", "表面上給了稱讚，但力度低到讓人聽成批評。", ["sing someone's praises", "give credit where it's due", "offer an unqualified endorsement"], ["大力稱讚某人", "給予應得的肯定", "表達毫無保留的支持"]],
    ["sweeping generalization", "/ˌswiːpɪŋ ˌdʒenərələˈzeɪʃən/", "n.", "以偏概全的概括", "Calling everyone in that city rude after one bad encounter is a _____.", "只因一次不愉快的碰面就說整座城市的人都沒禮貌，是以偏概全。", "sweeping 暗指出現過於廣泛的說法，缺乏足夠例證或例外條件。", ["measured assessment", "fair compromise", "specific observation"], ["審慎評估", "公平折衷", "針對特定情況的觀察"]],
    ["hold court", "/ˌhoʊld ˈkɔːrt/", "idiom", "在一群人面前侃侃而談", "She likes to _____ at dinner, telling stories while the whole table listens.", "她喜歡在晚餐時侃侃而談，整桌都會聽她說故事。", "hold court 帶有成為眾人關注焦點的意味，有時帶一點揶揄。", ["keep a low profile", "sit on the fence", "make herself scarce"], ["保持低調", "不表態", "趕緊離開"]],
  ]},
  { tier: 4, cefr: "C1", topic: "健身生活", rows: [
    ["diminishing returns", "/dɪˌmɪnɪʃɪŋ rɪˈtɜːrnz/", "n.", "邊際效益遞減", "Adding sets produced _____: each extra set improved performance less than the one before.", "增加組數帶來邊際效益遞減：每多一組的表現增益都比上一組小。", "diminishing returns 強調額外投入的效益變少，可以仍然是正成長。", ["accelerating gains", "fixed costs", "consistent improvements"], ["加速增加的收益", "固定成本", "持續一致的進步"]],
    ["autoregulate", "/ˌɔːtoʊˈreɡjəleɪt/", "v.", "依當天狀態調節訓練", "I _____ my lifting by adjusting the load to match how hard the warm-up sets feel.", "我依照暖身組的吃力程度調整重量，按當天狀態調節訓練。", "autoregulate 可搭配 training 或 workload，常依據當天用力感。", ["standardize", "suspend", "randomize"], ["標準化", "暫停", "隨機安排"]],
    ["movement economy", "/ˈmuːvmənt ɪˌkɑːnəmi/", "n.", "動作能量效率", "At the same running speed, lower oxygen use can indicate better _____.", "在相同跑速下，耗氧量較低可能表示動作能量效率更好。", "跑步研究常說 running economy，比較相同速度下的能量或耗氧成本。", ["peak velocity", "maximum strength", "stride length"], ["峰值速度", "最大肌力", "步幅"]],
    ["cumulative fatigue", "/ˈkjuːmjələtɪv fəˌtiːɡ/", "n.", "累積疲勞", "Her performance dipped due to _____ from several hard sessions without enough recovery.", "她連續多次高強度訓練又恢復不足，因累積疲勞而表現下滑。", "cumulative 指多次刺激的效果累加，常可搭配 build up。", ["acute injury", "training variety", "cardiovascular adaptation"], ["急性傷害", "訓練多樣性", "心血管適應"]],
  ]},
  { tier: 4, cefr: "C2", topic: "健身生活", rows: [
    ["training specificity", "/ˈtreɪnɪŋ ˌspesəˈfɪsəti/", "n.", "訓練專項性", "Practicing steep climbs for a mountain race is an example of _____.", "為山地賽事練習爬陡坡，是訓練專項性的例子。", "specificity 指適應與所練的動作、強度及目標需求相關。", ["exercise variability", "detraining", "passive recovery"], ["運動變化性", "停止訓練後的退化", "被動恢復"]],
    ["interindividual variability", "/ˌɪntərˌɪndəˈvɪdʒuəl ˌveriəˈbɪləti/", "n.", "個體間差異", "The researchers highlighted _____ because participants on the same program improved by very different amounts.", "受試者使用同一課表，進步幅度差很多，因此研究人員強調個體間差異。", "interindividual 是人與人之間。intraindividual 是同一個人內部的變化。", ["intraindividual variability", "measurement repeatability", "consensus on treatment"], ["個體內變異", "量測重複性", "治療共識"]],
    ["motor unit recruitment", "/ˈmoʊtər ˌjuːnɪt rɪˈkruːtmənt/", "n.", "運動單位徵召", "Activating additional groups of muscle fibers through their motor neurons is called _____.", "透過運動神經元讓更多組肌纖維參與出力，稱為運動單位徵召。", "motor unit 是一個運動神經元和它支配的肌纖維。", ["muscle protein synthesis", "tissue remodeling", "oxygen uptake"], ["肌肉蛋白質合成", "組織重塑", "攝氧"]],
    ["substrate utilization", "/ˈsʌbstreɪt ˌjuːtələˈzeɪʃən/", "n.", "能量基質利用", "The study compared fat and carbohydrate oxidation to examine _____ at different intensities.", "研究比較脂肪和碳水化合物的氧化情況，探討不同強度下的能量基質利用。", "運動生理裡的 substrate 可指脂肪或碳水化合物等用來供能的來源。", ["joint stability", "cardiac output", "motor coordination"], ["關節穩定性", "心輸出量", "動作協調"]],
  ]},
  { tier: 4, cefr: "C1", topic: "商務旅遊", rows: [
    ["binding commitment", "/ˌbaɪndɪŋ kəˈmɪtmənt/", "n.", "有約束力的承諾", "The signed agreement creates a _____ to buy the minimum quantity stated in the contract.", "簽署協議後，即產生有約束力的承諾，必須購買合約載明的最低數量。", "binding 強調義務有約束力。nonbinding proposal 是無約束力的提案。", ["tentative estimate", "nonbinding indication", "informal preference"], ["初步估計", "無約束力的意向", "非正式偏好"]],
    ["commercially viable", "/kəˌmɜːrʃəli ˈvaɪəbəl/", "adj.", "在商業上可行的", "The revised pricing made the service _____ by covering all costs and leaving a sustainable margin.", "修正後的定價能涵蓋所有成本並留下可持續的利潤，讓這項服務在商業上可行。", "viable 強調能成功運行或維持。technically viable 強調技術面可行。", ["technically obsolete", "financially unsustainable", "contractually prohibited"], ["技術已過時的", "財務上不可持續的", "合約所禁止的"]],
    ["material breach", "/məˈtɪriəl briːtʃ/", "n.", "重大違約", "The notice alleged a _____ because the supplier failed to deliver the core product promised in the contract.", "通知指出，供應商未交付合約承諾的核心商品，因此涉嫌重大違約。", "material 在此指實質而重要。breach of contract 指違反合約。", ["clerical error", "procedural courtesy", "price concession"], ["文書錯誤", "程序上的禮貌", "價格讓步"]],
    ["exercise discretion", "/ˌeksərsaɪz dɪˈskreʃən/", "phr.", "行使裁量權", "The manager may _____ rather than apply a fixed rule when deciding which refunds to approve.", "經理決定核准哪些退款時，可行使裁量權，無須一律套用固定規則。", "exercise one’s discretion 強調在授權範圍內自行判斷。", ["follow instructions blindly", "waive jurisdiction", "enforce a blanket ban"], ["盲目遵守指示", "放棄管轄權", "執行全面禁令"]],
  ]},
  { tier: 4, cefr: "C2", topic: "商務旅遊", rows: [
    ["price inelasticity", "/ˈpraɪs ˌɪnɪlæˈstɪsəti/", "n.", "對價格變動不敏感", "The observation that demand hardly changed after a price increase suggests _____.", "漲價後需求幾乎沒有變化，這個觀察顯示需求對價格變動不敏感。", "price elasticity 衡量數量對價格變化的反應程度。inelastic 表示反應小。", ["strong price sensitivity", "demand seasonality", "inventory volatility"], ["高度價格敏感性", "需求季節性", "存貨波動性"]],
    ["countervailing pressure", "/ˌkaʊntərˌveɪlɪŋ ˈpreʃər/", "n.", "相反方向的制衡壓力", "Competition from cheaper imports exerted _____ against the rising prices driven by local material costs.", "較便宜的進口品競爭抵消了本地材料成本帶來的部分漲價壓力。", "countervailing 常搭配 force、pressure 或 effect，表示作用方向相反。", ["compounding pressure", "administrative overhead", "market concentration"], ["疊加的壓力", "行政間接成本", "市場集中度"]],
    ["recourse", "/ˈriːkɔːrs/", "n.", "可採取的救濟或求助途徑", "If the carrier rejects the claim, the buyer's remaining _____ may be to use the dispute process.", "如果承運商拒絕理賠，買方剩下的救濟途徑可能是啟動爭議處理程序。", "have recourse to a process 指可以求助於某項程序。legal recourse 指法律救濟途徑。", ["remittance", "retainer", "rebate"], ["匯款", "預付委任費", "返利"]],
    ["redress", "/rɪˈdres/", "n.", "對損害的補救；救濟", "Customers can seek _____ when a seller refuses to correct an unfair charge.", "賣方拒絕更正不公平的收費時，顧客可以尋求補救或救濟。", "seek redress 指尋求糾正或補償。recourse 則常偏重可採用的途徑。", ["endorsement", "accreditation", "procurement"], ["背書；認可", "資格認證", "採購"]],
  ]},
  { tier: 4, cefr: "C2", topic: "文法片語", rows: [
    ["inasmuch as", "/ˌɪnəzˈmʌtʃ æz/", "conj.", "就……而言；因為……", "The objection is valid _____ it identifies a limit of the available evidence.", "就指出現有證據的限制而言，這個異議是合理的。", "可表示 in that 或 to the extent that。語域正式，常用來限制論點範圍。", ["even if", "as though", "until"], ["即使", "彷彿", "直到"]],
    ["insofar as", "/ˌɪnsəˈfɑːr æz/", "conj.", "在……的範圍內", "The approval applies only _____ the revisions stay within the agreed scope.", "只有在修訂內容符合議定範圍時，這份核准才適用。", "insofar as 限定適用的程度或範圍。書面也可看到 in so far as。", ["notwithstanding that", "in order that", "long after"], ["儘管……", "為了使……", "遠在……之後"]],
    ["lest", "/lest/", "conj.", "以免……", "We recorded the settings immediately _____ anyone forget the original values.", "我們立即記下設定，以免有人忘記原始數值。", "lest 本身帶否定目的。正式英語可接原形動詞，也可接 should。", ["so that", "inasmuch as", "even though"], ["使得；以便", "就……而言", "即使"]],
    ["notwithstanding", "/ˌnɑːtwɪθˈstændɪŋ/", "prep.", "儘管；不受……阻礙", "The team proceeded with the pilot, _____ the reservations raised by finance.", "儘管財務部門提出疑慮，團隊仍進行了試辦。", "可放名詞前或後，如 notwithstanding the delay 或 the delay notwithstanding。", ["pursuant to", "predicated on", "in anticipation of"], ["依照……", "以……為基礎", "預期……而事先準備"]],
    ["tantamount to", "/ˈtæntəmaʊnt tə/", "phr.", "無異於；實質等同於", "Deleting the only records would be _____ destroying the evidence.", "刪除唯一的紀錄，無異於銷毀證據。", "tantamount to 常用於嚴肅或負面的評價。to 後可接名詞或 V-ing。", ["at odds with", "contingent on", "incidental to"], ["與……不一致", "取決於……", "附帶於……"]],
    ["no sooner", "/ˌnoʊ ˈsuːnər/", "pat.", "剛一……就……", "_____ had we restarted the system than the warning reappeared.", "我們才剛重啟系統，警告就再度出現。", "句首 No sooner 用倒裝，搭配 than。Hardly 通常搭配 when。", ["hardly", "rarely", "only then"], ["才剛（常配 when）", "很少", "直到當時才"]],
    ["be that as it may", "/ˌbi ðæt æz ɪt ˈmeɪ/", "idiom", "即便如此", "“_____, we still need independent evidence,” she said after hearing the explanation.", "聽完解釋後，她說：「即便如此，我們還是需要獨立證據。」", "先承接前面的說法，再表明它不改變自己的要求。偏正式口語。", ["by all means", "for that very reason", "as a matter of course"], ["當然可以", "正是基於這個原因", "按慣例"]],
    ["all but", "/ˌɔːl ˈbʌt/", "adv.", "幾乎；差一點就完全", "After months without rain, the reservoir was _____ empty, with only a shallow pool remaining.", "幾個月沒下雨後，水庫幾乎見底，只剩一池淺水。", "all but empty 是幾乎全空。all but one 的 all but 則是「除了一個以外全都」。", ["far from", "anything but", "nowhere near"], ["遠非", "絕非", "根本還不到"]],
    ["much less", "/ˌmʌtʃ ˈles/", "conj.", "更不用說……", "They couldn't afford a second monitor, _____ a fully equipped test bench.", "他們連第二台螢幕都買不起，更不用說設備齊全的測試台。", "否定前項後用 much less 引出更難成立的後項。let alone 也常見。", ["as opposed to", "in addition to", "on the same terms as"], ["與……相對", "此外還有", "按與……相同的條件"]],
  ]},
];

const GRAMMAR_ROWS: GrammarRow[] = [
  ["plug in", "The charger is in your bag. Please _____ before the phone dies.", "plug it in", ["plug in it", "plug it into", "plug it"], "plug in 是可拆片語，代名詞放中間。plug it into 後面還需要接插座等目的地。"],
  ["pick up", "Mei is at the station. Can you _____ at six?", "pick her up", ["pick up her", "pick she up", "pick her"], "pick up 作「接人」時，受詞代名詞要置中，用 her 而非 she。"],
  ["wait for", "We need to _____ the next bus.", "wait for", ["wait to", "wait", "wait at"], "wait for 接等待的對象。wait at the stop 裡的 at 指等候地點。"],
  ["look at", "The report is open on my screen. Did you _____ page three?", "look at", ["look to", "look after", "look up to"], "look at 指看向某處。look up to a person 則是尊敬某人。"],
  ["good at", "She's good at _____ things clearly.", "explaining", ["explain", "to explain", "explains"], "at 是介系詞，後面接名詞或 V-ing。"],
  ["on time", "I missed the first slide because I wasn't _____. The session began at nine sharp.", "on time", ["at times", "on a time", "by times"], "be on time 表示準時。at times 表示有時。"],
  ["next to", "Which sentence puts Dana directly beside Ken?", "Dana sits next to Ken.", ["Dana sits behind Ken.", "Dana sits across from Ken.", "Dana sits far from Ken."], "next to 和 beside 都表示緊鄰某人或某物。"],
  ["a little", "Could I have _____ water? A spoonful is enough.", "a little", ["a few", "many", "several"], "water 在此不可數，用 a little 表少量。"],
  ["a few", "I emailed _____ customers to ask about their orders, just three of them.", "a few", ["a little", "a bit of", "plenty of"], "customers 是可數複數。a few 指幾位，符合後面的 three。"],
  ["be going to", "We bought the tickets yesterday. We _____ next Saturday.", "are going to fly", ["are going fly", "going to fly", "are go to fly"], "已規劃的未來可用 am/is/are going to ＋原形動詞。"],
  ["because of", "We took a taxi _____ the rain.", "because of", ["because", "even though", "so that"], "the rain 是名詞片語。because of 可以直接接名詞。"],
  ["follow up", "I'll follow up _____ the supplier about the quote.", "with", ["on", "at", "to"], "follow up with someone 是找某人跟進。follow up on something 是跟進一件事。"],
  ["recover from", "It took her two days to recover _____ the fatigue.", "from", ["of", "to", "about"], "造成疲勞的狀況用 recover from 引出。"],
  ["responsible for", "I'm responsible _____ checking the stock before each sale.", "for", ["to", "of", "with"], "工作職責用 responsible for。responsible to the manager 表示向主管負責。"],
  ["look forward to", "I look forward to _____ from you.", "hearing", ["hear", "heard", "have heard"], "to 在這裡是介系詞，後面接 V-ing。"],
  ["used to", "I no longer cycle to work, but I _____ every day.", "used to cycle", ["am used to cycling", "used to cycling", "use to cycle"], "描述現在已停止的過去習慣，肯定句用 used to ＋原形動詞。"],
  ["despite", "We shipped on Friday _____ the delay at the factory.", "despite", ["although", "despite of", "even though"], "despite 直接接名詞片語。although 和 even though 需要子句。"],
  ["unless", "We'll ship this afternoon unless the payment _____ to clear.", "fails", ["will fail", "failing", "fail"], "未來條件句的 unless 從句通常用現在式。payment 為單數，動詞加 s。"],
  ["end up", "They missed the last train and ended up _____ home.", "walking", ["to walk", "walk", "walked"], "end up 描述事情最後的結果，動作通常用 V-ing。"],
  ["be about to", "Wait a second. The meeting _____ start.", "is about to", ["about to", "is about", "is about starting"], "完整結構是 be about to ＋原形動詞。"],
  ["by the time", "By the time the carrier arrived, we _____ every order, so there was nothing left to do.", "had packed", ["are packing", "will pack", "have already packed"], "用 had packed 交代過去抵達前就已完成的打包工作。"],
  ["rather than", "We chose _____ rather than replace the board.", "to repair it", ["repairing it", "repaired it", "to repairing it"], "choose 可接不定詞。這句比較 to repair 和 (to) replace 兩個選項。"],
  ["rule out", "We've tested that theory. We can now _____.", "rule it out", ["rule out it", "rule it of", "rule away it"], "rule out 是可拆片語，it 放在中間。"],
  ["take with a grain of salt", "That rumor is unverified. I'd _____.", "take it with a grain of salt", ["take with it a grain of salt", "take it by a grain of salt", "take it from a grain of salt"], "用 take ＋受詞＋ with a grain of salt 表示對說法保持保留。"],
  ["subject to", "The agreement remains subject _____ final approval.", "to", ["with", "for", "on"], "subject to ＋名詞片語表示受某條件限制或需獲准。"],
  ["in light of", "_____ the new evidence, we revised the estimate.", "In light of", ["In light that", "In the light from", "In lights of"], "in light of 和 in the light of 都可用。後面可接 the new evidence 等名詞片語。"],
  ["account for", "Delivery charges _____ roughly one-fifth of our costs.", "account for", ["account of", "accounts for", "are accounted by"], "主詞 charges 是複數，用 account for 表示占某比例。"],
  ["not until", "Not until we checked the logs _____ the source of the reset.", "did we find", ["we found", "we did find", "had found we"], "否定副詞片語放句首時，主要子句倒裝。not until 引導的時間子句維持正常語序。"],
  ["would rather", "I'd rather you _____ the file until we've checked the figures.", "didn't send", ["won't send", "not sending", "don't to send"], "would rather 後換成 you 作主詞時，可用過去式表現在或未來的偏好。"],
  ["whether or not", "We'll report the outcome either way, _____ the pilot succeeds.", "whether or not", ["as soon or not", "unless or not", "as if not"], "either way 呼應是否成功都會回報，用 whether or not。"],
  ["so as to", "We muted the alerts so as _____ the recording.", "not to interrupt", ["to not interrupting", "not interrupt", "not to interrupting"], "so as to 的否定慣用 so as not to ＋原形動詞。"],
  ["put up with", "I can live with a little background noise, but I won't _____.", "put up with it all night", ["put it up with all night", "put up it with all night", "put with it up all night"], "put up with 不可拆，代名詞放在整個片語之後。"],
  ["be bound to", "With the connection that loose, the signal is bound _____ again.", "to drop", ["dropping", "drop", "to dropping"], "be bound to ＋原形動詞表示說話者預料某事必然發生。"],
  ["recourse", "If mediation fails, the buyer may have recourse _____ arbitration.", "to", ["of", "on", "at"], "have recourse to ＋程序或機構，表示可求助於該途徑。"],
  ["corroborate", "The new measurements corroborate _____ the first trial suggested.", "what", ["which", "whether", "how to"], "what the first trial suggested 是自由關係子句，整體作 corroborate 的受詞。"],
  ["inasmuch as", "Choose the phrase that means ‘in that respect’ here. The method is useful _____ it isolates one variable.", "inasmuch as", ["even if", "as though", "regardless of whether"], "inasmuch as 說明方法在哪個層面有用，在這裡近似 in that。"],
  ["insofar as", "The guarantee extends only _____ the damage results from normal use.", "insofar as", ["notwithstanding that", "in such a way that", "long before"], "only insofar as 限定適用範圍，這裡以損害是否來自正常使用為界。"],
  ["lest", "Choose the formal bare-subjunctive construction. Lock the cabinet lest anyone _____ the samples.", "take", ["takes", "taking", "would take"], "正式的 bare subjunctive 用原形 take，即使主詞是 anyone。英式也可用 should take。"],
  ["notwithstanding", "We completed the pilot, the limited budget _____.", "notwithstanding", ["because of", "irrespective", "although"], "notwithstanding 可置於名詞片語之後，表示儘管有那項限制。"],
  ["tantamount to", "Signing the letter would be tantamount to _____ the proposed terms.", "accepting", ["accept", "have accepted", "be accepting"], "tantamount to 的 to 是介系詞，接 V-ing 或名詞。"],
  ["no sooner", "No sooner had the courier left _____ we noticed the missing label.", "than", ["when", "then", "as"], "No sooner … than … 是固定搭配。Hardly … when … 表達接近的意思。"],
  ["be that as it may", "Which reply acknowledges a point but leaves the objection in place?", "Be that as it may, the data are incomplete.", ["For that reason alone, the data are convincing.", "By all means, submit the data today.", "That settles it; the data are sufficient."], "Be that as it may 承認對方說的可能成立，再提出仍然存在的異議。"],
  ["all but", "In ‘The tank was all but empty,’ what does ‘all but’ mean?", "almost", ["except for", "not at all", "exactly"], "all but 修飾 empty 表示幾乎。接數詞時可能表示「除了」。"],
  ["much less", "The new hire couldn't authorize a refund, _____ approve an entire budget.", "much less", ["if only", "as though", "in order to"], "much less 承接否定，帶出更不可能做到的事。authorize 與 approve 在此平行。"],
];

const grammarByTerm = new Map<string, Grammar>(
  GRAMMAR_ROWS.map(([term, prompt, answer, distractors, note]: GrammarRow): [string, Grammar] => [
    term, { prompt, answer, distractors, note },
  ]),
);

const tierCounts: Record<LegacyTier, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
export const LEGACY_ITEMS: StudyItem[] = WORD_GROUPS.flatMap(({ tier, cefr, topic, rows }: WordGroup): StudyItem[] =>
  rows.map(([term, ipa, pos, zh, clozeEn, exampleZh, tip, distractorsEn, distractorsZh]: WordRow): StudyItem => {
    const prefix = clozeEn.slice(0, clozeEn.indexOf("_____")).trimEnd();
    const answer = !prefix || /[.!?“]$/.test(prefix) ? term.charAt(0).toUpperCase() + term.slice(1) : term;
    return {
      id: `t${tier}_${String(++tierCounts[tier]).padStart(2, "0")}`,
      term, ipa, pos, zh, tier: legacyItemTier(tier, cefr), cefr, topic: LEGACY_TOPICS[topic], archived: true, exampleZh, tip, clozeEn, distractorsEn, distractorsZh,
      exampleEn: clozeEn.replace("_____", answer),
      grammar: grammarByTerm.get(term),
    };
  }),
);
function legacyItemTier(tier: LegacyTier, cefr: Cefr): Tier {
  if (cefr === "A2") return 1;
  if (cefr === "B1") return 2;
  if (cefr === "B2") return tier === 2 ? 3 : 4;
  return cefr === "C1" ? 5 : 6;
}
