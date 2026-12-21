import { ArrowLeftRight, BookOpen, Check, ChevronDown, Layers, Search, Star } from "lucide-react";
import { motion } from "framer-motion";
import { useMemo, useState } from "react";
import { AudioControls, SelectField, StarButton } from "../components/ui";
import { spring } from "../components/presentation";
import { WordExample } from "../components/QuestionCard";
import { ITEMS, TIERS, TOPICS } from "../data/wordBank";
import { TIER_LABEL } from "../engine/rankSystem";
import { getDeck, masteryOf, reviewSchedule } from "../engine/srsEngine";
import type { Accent, Difficulty, Progress, Rating, Topic, VocabItem } from "../types";

const ratings: { value: Rating; label: string; tone: string }[] = [
  { value: 1, label: "忘記", tone: "red" }, { value: 3, label: "模糊", tone: "amber" },
  { value: 4, label: "認識", tone: "cyan" }, { value: 5, label: "秒答", tone: "green" },
];
const masteryOptions = ["未學", "學習中", "易錯", "已精通", "已收藏"];
type CardProps = { progress: Progress; at: number; onAccent: (accent: Accent) => void; onStar: (id: string) => void; onReview: (id: string, rating: Rating) => void };

function Flashcard({ item, progress, at, onAccent, onStar, onReview }: CardProps & { item: VocabItem }) {
  const [flipped, setFlipped] = useState(false);
  function grade(rating: Rating) {
    setFlipped(false);
    onReview(item.id, rating);
  }
  return (
    <div className="flashcard-wrap">
      <div className="card-perspective">
        <button type="button" className="flip-trigger" aria-pressed={flipped}
          aria-label={flipped ? `${item.term}，${item.zh}，翻回單字` : `${item.term}，翻面查看中文`} onClick={() => setFlipped(!flipped)}>
          <motion.div className="card-rotator" initial={false} animate={{ rotateY: flipped ? 180 : 0 }} transition={spring}>
            <div className="card-face card-front framed" aria-hidden={flipped}>
              <div className="flashcard-grid" aria-hidden="true" />
              <span className="mode-tag"><span className="tag-diamond" />{item.cefr} · {item.topic}</span>
              <div className="flashcard-term" lang="en">{item.term}</div>
              <div className="prompt-ipa">{item.ipa} <span>{item.pos}</span></div>
              <span className="flip-hint"><ArrowLeftRight size={15} />點一下翻面</span>
            </div>
            <div className="card-face card-back framed" aria-hidden={!flipped}>
              <span className="mode-tag"><span className="tag-diamond" />{item.pos}</span>
              <div className="flashcard-term">{item.zh}</div>
              <p lang="en">{item.exampleEn}</p>
              <p>{item.exampleZh}</p>
              <span className="flip-hint"><ArrowLeftRight size={15} />翻回單字</span>
            </div>
          </motion.div>
        </button>
      </div>
      <div className="flashcard-controls">
        <AudioControls text={flipped ? item.exampleEn : item.term} accent={progress.accent} onAccent={onAccent} />
        <StarButton marked={progress.bookmarks.includes(item.id)} onClick={() => onStar(item.id)} />
      </div>
      <div className="grading-heading"><strong>記憶評分</strong><span>{flipped ? "選擇下次複習時間" : "翻面後即可評分"}</span></div>
      <div className="rating-grid">
        {ratings.map(({ value, label, tone }) => {
          const { interval } = reviewSchedule(progress.items[item.id]?.srs, value, at);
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

function Deck(props: CardProps) {
  const { progress, at, onReview } = props;
  const [difficulty, setDifficulty] = useState<Difficulty>("auto");
  const [reviewed, setReviewed] = useState<string[]>([]);
  const deck = useMemo(() => getDeck(progress, difficulty, at), [progress, difficulty, at]);
  const item = deck.find((entry) => !reviewed.includes(entry.id)) ?? deck[0];
  const scheduled = ITEMS.filter((entry) => {
    const review = progress.items[entry.id]?.srs;
    return (difficulty === "auto" || entry.tier === difficulty) && review && review.due > at;
  }).length;
  return (
    <section className="panel deck-panel">
      <div className="deck-toolbar">
        <div><strong>{deck.length}</strong><span>張待學習</span>{scheduled > 0 && <span className="deck-scheduled"> · {scheduled} 張已排程</span>}</div>
        <SelectField label="複習範圍" value={difficulty} onChange={(event) => {
          setDifficulty(event.target.value === "auto" ? "auto" : Number(event.target.value) as Difficulty);
          setReviewed([]);
        }}>
          <option value="auto">依目前段位</option>
          {TIERS.map((tier) => <option key={tier} value={tier}>{TIER_LABEL[tier]}</option>)}
        </SelectField>
      </div>
      {item ? <Flashcard key={item.id} {...props} item={item} onReview={(id, rating) => {
        setReviewed((previous) => previous.includes(id) ? previous : [...previous, id]);
        onReview(id, rating);
      }} /> : (
        <div className="empty-panel"><Check size={32} /><h2>這個範圍已複習完畢</h2><p>選擇其他分級，或等下一次複習排程。</p></div>
      )}
    </section>
  );
}

function Vault({ progress, onAccent, onStar }: Pick<CardProps, "progress" | "onAccent" | "onStar">) {
  const [query, setQuery] = useState("");
  const [tier, setTier] = useState("all");
  const [topic, setTopic] = useState<Topic | "all">("all");
  const [mastery, setMastery] = useState("all");
  const [open, setOpen] = useState<string | null>(null);
  const filtered = useMemo(() => {
    const keyword = query.trim().toLocaleLowerCase();
    return ITEMS.filter((item) =>
      (tier === "all" || item.tier === Number(tier)) && (topic === "all" || item.topic === topic) &&
      (mastery === "all" || (mastery === "已收藏" ? progress.bookmarks.includes(item.id) : masteryOf(progress, item.id) === mastery)) &&
      (!keyword || `${item.term} ${item.zh} ${item.topic} ${item.exampleEn} ${item.exampleZh}`.toLocaleLowerCase().includes(keyword)),
    );
  }, [mastery, progress, query, tier, topic]);
  return (
    <>
      <div className="panel vault-filters">
        <label className="vault-search"><Search size={18} /><input type="search" value={query} placeholder="搜尋單字、中文或例句" aria-label="搜尋題庫" onChange={(event) => setQuery(event.target.value)} /></label>
        <div className="vault-selects">
          <SelectField label="分級" value={tier} onChange={(event) => setTier(event.target.value)}>
            <option value="all">全部分級</option>{TIERS.map((value) => <option key={value} value={value}>{TIER_LABEL[value]}</option>)}
          </SelectField>
          <SelectField label="主題" value={topic} onChange={(event) => setTopic(event.target.value as Topic | "all")}>
            <option value="all">全部主題</option>{TOPICS.map((value) => <option key={value} value={value}>{value}</option>)}
          </SelectField>
          <SelectField label="熟練度" value={mastery} onChange={(event) => setMastery(event.target.value)}>
            <option value="all">所有狀態</option>{masteryOptions.map((value) => <option key={value}>{value}</option>)}
          </SelectField>
        </div>
      </div>
      <p className="vault-count" aria-live="polite">顯示 <strong>{filtered.length}</strong>／{ITEMS.length} 項</p>
      <div className="vault-list">
        {filtered.map((item) => (
          <article className={`panel vault-item ${open === item.id ? "vault-item-open" : ""}`} key={item.id}>
            <div className="vault-item-top">
              <button type="button" aria-expanded={open === item.id} aria-controls={`vault-${item.id}`} onClick={() => setOpen(open === item.id ? null : item.id)}>
                <span className="level-tag">{item.cefr}</span><span className="vault-word"><strong lang="en">{item.term}</strong><span>{item.zh}</span></span>
                <span className="vault-mastery">{masteryOf(progress, item.id)}</span><ChevronDown className={open === item.id ? "chevron-open" : ""} size={16} />
              </button>
              <StarButton marked={progress.bookmarks.includes(item.id)} onClick={() => onStar(item.id)} />
            </div>
            {open === item.id && <div className="vault-detail" id={`vault-${item.id}`}>
              <div className="vault-detail-header"><span className="mono">{item.ipa} · {item.pos}</span><AudioControls text={item.term} accent={progress.accent} onAccent={onAccent} /></div>
              <WordExample item={item} accent={progress.accent} /><p>{item.tip}</p>
            </div>}
          </article>
        ))}
        {!filtered.length && <div className="panel empty-panel"><Search size={32} /><h2>找不到符合條件的單字</h2><p>試試其他關鍵字或篩選條件。</p></div>}
      </div>
    </>
  );
}

export function CardsView(props: CardProps) {
  const [view, setView] = useState<"deck" | "vault">("deck");
  return (
    <>
      <div className="view-intro">
        <p className="overline"><BookOpen size={15} /> 單字與片語</p>
        <h1>單字卡</h1>
        <p>透過間隔複習記熟單字，也能搜尋完整題庫。</p>
      </div>
      <div className="focused-layout">
        <div className="segmented panel" aria-label="單字卡功能">
          <button type="button" aria-pressed={view === "deck"} onClick={() => setView("deck")}><Layers size={17} />SRS 單字卡</button>
          <button type="button" aria-pressed={view === "vault"} onClick={() => setView("vault")}><Star size={17} />168 題庫總覽</button>
        </div>
        {view === "deck" ? <Deck {...props} /> : <Vault {...props} />}
      </div>
    </>
  );
}
