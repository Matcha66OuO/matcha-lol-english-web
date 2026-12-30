// One entry per festival. A new festival is a new entry here plus its two
// pictures in FestivalArt.tsx and its three rewards in duel.ts: no new rules.
// Ids and terms are written into saves, so never rename or reuse them.
export type FestivalWord = { term: string; ipa: string; pos: string; zh: string; en: string; example: string };
export type Festival = {
  id: string; name: string; token: string; emoji: string; hello: string;
  /** First and last day, local calendar, by year. */
  dates: Record<number, [string, string]>;
  colors: { main: string; deep: string };
  rewards: { avatar: string; frame: string; title: string };
  groups: { name: string; words: FestivalWord[] }[];
};
const w = (term: string, ipa: string, pos: string, zh: string, en: string, example: string): FestivalWord => ({ term, ipa, pos, zh, en, example });

export const FESTIVALS: Festival[] = [{
  id: "spring", name: "春節", token: "紅包", emoji: "🧧", hello: "新年快樂！每天來領一個紅包喵。",
  dates: { 2027: ["2027-2-1", "2027-2-14"] },
  colors: { main: "#e2453c", deep: "#5a0f1c" },
  rewards: { avatar: "avatar-festival-spring", frame: "frame-festival-spring", title: "title-festival-spring" },
  groups: [
    { name: "吃團圓飯", words: [
      w("reunion", "/ˌriːˈjuːnjən/", "n.", "團圓", "We have a family reunion dinner on New Year's Eve.", "我們除夕會吃團圓飯。"),
      w("relative", "/ˈrelətɪv/", "n.", "親戚", "My relatives always ask about my job.", "親戚總是會問我的工作。"),
      w("dumpling", "/ˈdʌmplɪŋ/", "n.", "餃子", "Grandma made fifty dumplings this morning.", "奶奶今天早上包了五十顆餃子。"),
      w("leftovers", "/ˈleftoʊvərz/", "n.", "剩菜", "We ate leftovers for three days.", "我們吃了三天的剩菜。"),
      w("red envelope", "/ˌred ˈenvəloʊp/", "n.", "紅包", "I gave my niece a red envelope.", "我給了姪女一個紅包。"),
    ] },
    { name: "過年準備", words: [
      w("lunar calendar", "/ˌluːnər ˈkælɪndər/", "n.", "農曆", "The date changes because it follows the lunar calendar.", "日期每年不同，因為是照農曆算的。"),
      w("decorate", "/ˈdekəreɪt/", "v.", "佈置", "They decorated the front door with red paper.", "他們用紅紙佈置大門。"),
      w("sweep", "/swiːp/", "v.", "掃地", "Don't sweep the floor on New Year's Day.", "大年初一不要掃地。"),
      w("lantern", "/ˈlæntərn/", "n.", "燈籠", "Red lanterns hang above the street.", "街道上方掛著紅燈籠。"),
      w("festive", "/ˈfestɪv/", "adj.", "有過節氣氛的", "The whole town feels festive this week.", "這禮拜整個鎮上都很有過節氣氛。"),
    ] },
    { name: "拜拜", words: [
      w("ancestor", "/ˈænsestər/", "n.", "祖先", "Families prepare food for their ancestors.", "家家戶戶會準備食物拜祖先。"),
      w("temple", "/ˈtempəl/", "n.", "廟", "The temple is crowded on the first day.", "初一的廟裡人山人海。"),
      w("incense", "/ˈɪnsens/", "n.", "拜拜用的香", "She lit three sticks of incense.", "她點了三支香。"),
      w("blessing", "/ˈblesɪŋ/", "n.", "祝福", "Grandpa gave us his blessing for the new year.", "爺爺給了我們新年的祝福。"),
      w("tradition", "/trəˈdɪʃən/", "n.", "傳統", "Staying up late is a New Year tradition.", "守歲是過年的傳統。"),
    ] },
    { name: "熱鬧一下", words: [
      w("celebrate", "/ˈselɪbreɪt/", "v.", "慶祝", "How do you celebrate the New Year?", "你們怎麼慶祝新年？"),
      w("firecracker", "/ˈfaɪərˌkrækər/", "n.", "鞭炮", "The firecrackers scared the cat.", "鞭炮嚇到貓了。"),
      w("parade", "/pəˈreɪd/", "n.", "遊行", "The parade starts at ten.", "遊行十點開始。"),
      w("zodiac", "/ˈzoʊdiæk/", "n.", "生肖", "The goat is one of the twelve zodiac animals.", "羊是十二生肖之一。"),
      w("prosperity", "/prɑːˈsperəti/", "n.", "興旺、富足", "Fish is a symbol of prosperity.", "魚象徵富足。"),
    ] },
  ],
}];
