import { fitWords } from "../components/fitWords";
import { CustomDeck } from "./CustomDeck";
import { ArrowLeftRight, BookOpen, Check, ChevronDown, Layers, Search, Star } from "lucide-react";
import { motion } from "framer-motion";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { Action, AudioControls, SelectField, StarButton } from "../components/ui";
import { spring } from "../components/presentation";
import { WordExample } from "../components/QuestionCard";
import { CEFR_LEVELS, ITEMS, PARAPHRASE_ITEMS, PART2_ITEMS, PASSAGE_ITEMS, TIERS, WORD_SKILL_ITEMS, TOPICS, matchesTopic, savedLegacyItems } from "../data/wordBank";
import { TIER_LABEL, TIER_TOEIC } from "../engine/rankSystem";
import { deckOverview, type DeckCard, masteryOf, reviewSchedule } from "../engine/srsEngine";
import { recallPrompt, recallRating } from "../engine/recall";
import { stopSpeech } from "../engine/speech";
import type { Accent, Cefr, Difficulty, Progress, Rating, StudyItem, Topic } from "../types";

const ratings: { value: Rating; label: string; tone: string }[] = [
  { value: 1, label: "忘記", tone: "red" }, { value: 3, label: "模糊", tone: "amber" },
  { value: 4, label: "認識", tone: "cyan" }, { value: 5, label: "秒答", tone: "green" },
];
const masteryOptions = ["未學", "學習中", "易錯", "已攻克", "已精通", "已收藏"];
type CardProps = { onCards: (cards: Progress["customCards"]) => void; progress: Progress; at: number; onAccent: (accent: Accent) => void; onStar: (id: string) => void; onReview: (id: string, rating: Rating, recall?: boolean) => void };

function Flashcard({ item, progress, at, onAccent, onStar, onReview }: CardProps & { item: DeckCard }) {
  const [flipped, setFlipped] = useState(false);
  const { term: prompt, zh: answer } = item;
  function grade(rating: Rating) {
    stopSpeech();
    setFlipped(false);
    onReview(item.id, rating);
  }
  return (
    <div className="flashcard-wrap">
      <div className="card-perspective">
        <button type="button" className="flip-trigger" aria-pressed={flipped}
          aria-label={flipped ? `${answer}，翻回正面` : `${prompt}，翻面查看答案`} onClick={() => { stopSpeech(); setFlipped(!flipped); }}>
          <motion.div className="card-rotator" initial={false} animate={{ rotateY: flipped ? 180 : 0 }} transition={spring}>
            <div className="card-face card-front framed" aria-hidden={flipped}>
              <div className="flashcard-grid" aria-hidden="true" />
              <span className="mode-tag"><span className="tag-diamond" />{item.custom ? "自訂單字卡" : `${item.cefr} · ${item.topic}`}</span>
              <div ref={fitWords} className="flashcard-term" lang="en">{prompt}</div>
              {item.pos && <div className="prompt-ipa">{item.ipa} <span>{item.pos}</span></div>}
              <span className="flip-hint"><ArrowLeftRight size={15} />點一下翻面</span>
            </div>
            <div className="card-face card-back framed" aria-hidden={!flipped}>
              <span className="mode-tag"><span className="tag-diamond" />{item.custom ? "自訂單字卡" : item.pos}</span>
              <div className="flashcard-term" lang="zh-Hant">{answer}</div>
              {item.exampleEn && <p lang="en">{item.exampleEn}</p>}
              {(item.exampleZh || item.sentenceZh || item.tip) && <p>{item.exampleZh || item.sentenceZh || item.tip}</p>}
              {item.collocation && <p>常用搭配｜{item.collocation}</p>}
              <span className="flip-hint"><ArrowLeftRight size={15} />翻回正面</span>
            </div>
          </motion.div>
        </button>
      </div>
      <div className="flashcard-controls">
        <AudioControls text={flipped ? item.exampleEn ?? item.term : prompt} accent={progress.accent} onAccent={onAccent} />
        {!item.custom && <StarButton marked={progress.bookmarks.includes(item.id)} onClick={() => onStar(item.id)} />}
      </div>
      <div className="grading-heading"><strong>記憶評分</strong><span>{flipped ? "選擇下次複習時間" : "翻面後即可評分"}</span></div>
      <div className="rating-grid">
        {ratings.map(({ value, label, tone }) => {
          const { interval } = reviewSchedule(item.srs, value, at);
          return (
            <motion.button type="button" key={value} className={`rating-button ${tone}`} disabled={!flipped}
              whileTap={flipped ? { scale: .94 } : undefined} transition={spring} onClick={() => grade(value)}>
              <strong>{label}</strong><span>{interval ? `${interval} 天後` : "稍後再複習"}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

type RecallResult = { card: DeckCard; input: string; answer: string; rating: 4 | 1 };

export function RecallCard({ item, submit }: { item: DeckCard; submit: (result: RecallResult) => void }) {
  const prompt = recallPrompt(item)!;
  return <form className="recall" autoComplete="off" onSubmit={event => {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("response") as HTMLInputElement;
    if (!input.value.trim()) return;
    submit({ card: item, input: input.value.trim(), answer: prompt.answer, rating: recallRating(input.value, prompt.answer) });
  }}>
    <strong>{item.zh}</strong>
    <p lang="en">{prompt.masked}</p>
    <label htmlFor="recall-input">首字母 {prompt.answer[0]} · 共 {prompt.answer.length} 個字母，請填入句中的詞形</label>
    <div className="recall-entry">
      <input id="recall-input" name="response" lang="en" required pattern=".*\S.*" placeholder="輸入英文單字"
        autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="done" />
      <Action type="submit">核對</Action>
    </div>
  </form>;
}

const ROUND = 15;

function Deck(props: CardProps) {
  const { progress, at, onReview } = props;
  const [difficulty, setDifficulty] = useState<Difficulty>("auto");
  const [reviewed, setReviewed] = useState<Set<string>>(() => new Set());
  const [recall, setRecall] = useState(false);
  const [result, setResult] = useState<RecallResult | null>(null);
  const { deck, scheduled } = useMemo(() => {
    const overview = deckOverview(progress, difficulty, at);
    return recall ? { deck: overview.deck.filter(card => recallPrompt(card)), scheduled: 0 } : overview;
  }, [progress, difficulty, at, recall]);
  function reset() {
    stopSpeech();
    setResult(null);
    setReviewed(new Set());
  }
  const item = deck.find((entry) => !reviewed.has(entry.id)) ?? deck[0];
  // The whole backlog runs to thousands of cards; show one sitting at a time.
  const left = deck.filter(entry => !reviewed.has(entry.id)).length;
  const round = Math.min(ROUND, left + reviewed.size);
  const done = reviewed.size;
  return (
    <section className="panel deck-panel">
      <div className="segmented panel recall-switch" role="group" aria-label="複習模式">
        {["翻卡複習", "語境拼字"].map((label, index) => <button key={label} type="button"
          aria-pressed={recall === Boolean(index)} onClick={() => {
            if (recall !== Boolean(index)) { reset(); setRecall(Boolean(index)); }
          }}>{label}</button>)}
      </div>
      <div className="deck-toolbar">
        <div><strong>{done}</strong><span>/ {round} 張 · 本輪</span>{scheduled > 0 && <span className="deck-scheduled"> · {scheduled} 張已排程</span>}</div>
        <SelectField label="複習範圍" value={difficulty} onChange={(event) => {
          // The deck item changes with the range; the old card's audio
          // must not keep playing over the new card's front.
          reset();
          setDifficulty(event.target.value === "auto" ? "auto" : Number(event.target.value) as Difficulty);
        }}>
          <option value="auto">依目前段位</option>
          {TIERS.map((tier) => <option key={tier} value={tier}>{TIER_LABEL[tier]} · {TIER_TOEIC[tier]}</option>)}
        </SelectField>
      </div>
      {result ? <div className="recall">
        <strong role="status">{result.rating === 4 ? "答對了" : "再練一次"} · {result.answer}</strong>
        {result.rating === 1 && <p>你的答案｜{result.input}</p>}
        <p>{result.card.term} · {result.card.zh}</p>
        <p lang="en">{result.card.exampleEn}</p>
        {(result.card.exampleZh ?? result.card.sentenceZh) && <p>{result.card.exampleZh ?? result.card.sentenceZh}</p>}
        {result.card.collocation && <p>常用搭配｜{result.card.collocation}</p>}
        <AudioControls text={result.answer} accent={progress.accent} onAccent={props.onAccent} />
        <Action autoFocus onClick={() => { stopSpeech(); setResult(null); }}>下一張</Action>
      </div> : done >= ROUND ? <div className="empty-panel"><Check size={32} /><h2>這輪 {done} 張完成</h2>
        <p>忘記的卡片會再排進來。休息一下，或再來一輪。</p><Action className="action-primary" onClick={reset}>再來一輪</Action></div>
      : recall ? item ? <RecallCard key={item.id} item={item} submit={response => {
        setResult(response);
        setReviewed(previous => new Set(previous).add(item.id));
        onReview(item.id, response.rating, true);
      }} /> : <div className="empty-panel"><h2>目前沒有可拼字的例句</h2>
        <p>請切換複習範圍，或在自訂牌組加入含有目標單字的英文例句。</p></div>
      : item ? <Flashcard key={item.id} {...props} item={item} onReview={(id, rating) => {
        setReviewed((previous) => new Set(previous).add(id));
        onReview(id, rating);
      }} /> : (
        <div className="empty-panel"><Check size={32} /><h2>這個範圍已複習完畢</h2><p>選擇其他分級，或等下一次複習排程。</p></div>
      )}
    </section>
  );
}

const PAGE_SIZE = 40;

function searchableText(item: StudyItem) {
  return [item.term, item.zh, item.topic, item.exampleEn, item.exampleZh, item.tip, item.grammar?.prompt, item.passage?.passage, item.passage?.question]
    .filter(Boolean).join(" ").toLowerCase();
}

const vaultIndex = [...ITEMS, ...PART2_ITEMS, ...PARAPHRASE_ITEMS, ...PASSAGE_ITEMS, ...WORD_SKILL_ITEMS].map((item) => ({ item, text: searchableText(item) }));
const formatCount = new Intl.NumberFormat("zh-TW");

function Vault({ progress, onAccent, onStar }: Pick<CardProps, "progress" | "onAccent" | "onStar">) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [cefr, setCefr] = useState<Cefr | "all">("all");
  const [topic, setTopic] = useState<Topic | "all">("all");
  const [mastery, setMastery] = useState("all");
  const [open, setOpen] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const heading = useRef<HTMLParagraphElement>(null);
  const marks = useMemo(() => new Set(progress.bookmarks), [progress.bookmarks]);

  const filtered = useMemo(() => {
    const keyword = deferredQuery.trim().toLowerCase();
    const legacy = keyword || mastery !== "all"
      ? savedLegacyItems(progress).map((item) => ({ item, text: searchableText(item) })) : [];
    return [...vaultIndex, ...legacy].filter(({ item, text }) =>
      (cefr === "all" || item.cefr === cefr) && matchesTopic(item, topic) &&
      (mastery === "all" || (mastery === "已收藏" ? marks.has(item.id) : masteryOf(progress, item.id) === mastery)) &&
      (!keyword || text.includes(keyword)),
    );
  }, [cefr, deferredQuery, marks, mastery, progress, topic]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(0, totalPages - 1));
  const start = currentPage * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  function resetPage() {
    setOpen(null);
    setPage(0);
  }

  function goToPage(next: number) {
    setOpen(null);
    setPage(next);
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }

  return (
    <>
      <div className="panel vault-filters">
        <label className="vault-search"><Search size={18} /><input type="search" autoCapitalize="off" autoCorrect="off" value={query} placeholder="搜尋單字、文法或例句"
          aria-label="搜尋題庫" onChange={(event) => { setQuery(event.target.value); resetPage(); }} /></label>
        <div className="vault-selects">
          <SelectField label="CEFR" value={cefr} onChange={(event) => { setCefr(event.target.value as Cefr | "all"); resetPage(); }}>
            <option value="all">全部</option>{CEFR_LEVELS.map((value) => <option key={value} value={value}>{value === "A1" ? "A1 入門" : value}</option>)}
          </SelectField>
          <SelectField label="主題" value={topic} onChange={(event) => { setTopic(event.target.value as Topic | "all"); resetPage(); }}>
            <option value="all">全部主題</option>{TOPICS.map((value) => <option key={value}>{value}</option>)}
          </SelectField>
          <SelectField label="熟練度" value={mastery} onChange={(event) => { setMastery(event.target.value); resetPage(); }}>
            <option value="all">所有狀態</option>{masteryOptions.map((value) => <option key={value}>{value}</option>)}
          </SelectField>
        </div>
      </div>
      <p className="vault-count" ref={heading} tabIndex={-1} aria-live="polite">
        <strong>{formatCount.format(filtered.length)}</strong> 筆結果
        {visible.length > 0 && <span> · 第 {formatCount.format(start + 1)}–{formatCount.format(start + visible.length)} 筆</span>}
      </p>
      <div className="vault-list">
        {visible.map(({ item }) => (
          <article className={`panel vault-item ${open === item.id ? "vault-item-open" : ""}`} key={item.id}>
            <div className="vault-item-top">
              <button type="button" aria-expanded={open === item.id} aria-controls={open === item.id ? `vault-${item.id}` : undefined}
                onClick={() => { stopSpeech(); setOpen(open === item.id ? null : item.id); }}>
                <span className="level-tag">{item.cefr}</span><span className="vault-word"><strong ref={fitWords} lang="en">{item.term}</strong><span>{item.zh}</span></span>
                <span className="vault-mastery">{masteryOf(progress, item.id)}</span><ChevronDown className={open === item.id ? "chevron-open" : ""} size={16} />
              </button>
              <StarButton marked={marks.has(item.id)} onClick={() => onStar(item.id)} />
            </div>
            {open === item.id && <div className="vault-detail" id={`vault-${item.id}`}>
              <div className="vault-detail-header">
                <span className="mono">{item.passage ? `${item.passage.kind === "listening" ? "Part 3/4" : "Part 7"} · ${item.passage.skill} · ${item.topic}` : item.part2 ? `Part 2 · ${item.part2.trap}` : item.paraphrase ? `Part 7 · ${item.topic}`
                  : item.part ? `Part ${item.part} · ${item.topic}` : [item.ipa, item.pos].filter(Boolean).join(" · ")}</span>
                {!item.part && !item.part2 && !item.passage && <AudioControls text={item.term} accent={progress.accent} onAccent={onAccent} />}
              </div>
              <WordExample item={item} accent={progress.accent} />
              {item.tip && <p>{item.tip}</p>}
            </div>}
          </article>
        ))}
        {!visible.length && <div className="panel empty-panel"><Search size={32} /><h2>找不到符合條件的題目</h2><p>試試其他關鍵字或篩選條件。</p></div>}
      </div>
      {totalPages > 1 && <div className="vault-pages" role="group" aria-label="題庫分頁">
        <Action disabled={currentPage === 0} onClick={() => goToPage(currentPage - 1)}>上一頁</Action>
        <span>{currentPage + 1} / {totalPages}</span>
        <Action disabled={currentPage >= totalPages - 1} onClick={() => goToPage(currentPage + 1)}>下一頁</Action>
      </div>}
    </>
  );
}

export function CardsView(props: CardProps) {
  const [view, setView] = useState<"deck" | "vault" | "custom">("deck");
  return (
    <>
      <div className="view-intro">
        <p className="overline"><BookOpen size={15} /> 多益字彙與文法</p>
        <h1>單字卡</h1>
      </div>
      <div className="focused-layout">
        <div className="segmented panel triple" aria-label="單字卡功能">
          <button type="button" aria-pressed={view === "deck"} onClick={() => { stopSpeech(); setView("deck"); }}><Layers size={17} />複習卡片</button>
          <button type="button" aria-pressed={view === "vault"} onClick={() => { stopSpeech(); setView("vault"); }}><Star size={17} />題庫總覽</button>
          <button aria-pressed={view === "custom"} onClick={() => { stopSpeech(); setView("custom"); }}>我的自訂牌組</button>
        </div>
        {view === "custom" ? <CustomDeck progress={props.progress} save={props.onCards} /> : view === "deck" ? <Deck {...props} /> : <Vault {...props} />}
      </div>
    </>
  );
}
