import { fitWords } from "../components/fitWords";
import { useMemo, useRef, useState } from "react";
import { previewCards, wordKey } from "../engine/customCards";
import { fitsBackup } from "../engine/storage";
import type { CustomCard, Progress } from "../types";

const blank = { word: "", meaning: "", example: "" };
export function CustomDeck({ progress, save }: { progress: Progress; save: (cards: CustomCard[]) => void }) {
  const cards = progress.customCards;
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [text, setText] = useState("");
  const [draft, setDraft] = useState(blank);
  const [editing, setEditing] = useState(-1);
  const [index, setIndex] = useState(0);
  const [back, flip] = useState(false);
  const [notice, report] = useState("");
  const preview = useMemo(() => previewCards(text, cards), [text, cards]);
  const duplicate = cards.some((c, i) => i !== editing && wordKey(c.word) === wordKey(draft.word));
  const card = cards[index] ?? cards[0];
  function reset() { setDraft(blank); setEditing(-1); flip(false); }
  function change(next: CustomCard[]) {
    if (next.length >= cards.length && !fitsBackup({ ...progress, customCards: next })) { report("牌組超出儲存空間，請減少卡片或例句。"); return false; }
    save(next);
    reset();
    report("已更新牌組");
    return true;
  }
  return <div className="custom-deck">
    {notice && <div role="status">{notice}</div>}
    {card ? <section className="panel deck-tools">
      <button className="study-face" onClick={() => flip(!back)}>
        <small>◆　{cards.indexOf(card)+1} / {cards.length}　◆</small>
        <strong ref={fitWords} lang={back ? "zh-Hant" : "en"}>{back ? card.meaning : card.word}</strong>
        {back && <span>{card.example}</span>}<small>點擊翻面</small>
      </button>
      <div className="deck-actions">{[-1,1].map(step => <button className="training-chip" key={step} onClick={() => {
        setIndex((cards.indexOf(card)+cards.length+step)%cards.length); flip(false);
      }}>{step < 0 ? "上一張" : "下一張"}</button>)}</div>
    </section> : <p className="panel deck-tools">還沒有自訂單字卡。貼上 Anki 文字、匯入檔案或新增第一張卡片。</p>}
    <section className="panel deck-tools">
      <h2>匯入單字卡</h2>
      <small>每行一張，用逗號或 Tab 分隔。例句可省略。單字不分大小寫，重複時保留原卡。</small>
      <textarea aria-label="貼上單字卡" rows={4} placeholder="deadline, 截止日期, We met the deadline." value={text} onChange={e => { setText(e.target.value); setFileName(""); }} />
      <button type="button" className="deck-file-button" onClick={() => fileInput.current?.click()}>
        選擇檔案 (.csv / .tsv / .txt)
      </button>
      <small role="status">{fileName ? <>已選擇檔案：<bdi>{fileName}</bdi></> : "尚未選擇檔案"}</small>
      <input hidden ref={fileInput} type="file" accept=".csv,.tsv,.txt" onChange={async e => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (file) try { setText(await file.text()); setFileName(file.name); } catch { report("檔案無法讀取，請改用貼上文字。"); }
      }}/>
      {text && <><b>新增 {preview.added.length}　重複 {preview.duplicates}　格式錯誤 {preview.errors}</b>
        {preview.added.slice(0,3).map(c => <small key={c.word}>{c.word} · {c.meaning}</small>)}
        <button className="export-card" disabled={!preview.added.length} onClick={() => {
          if (change([...cards,...preview.added])) { setText(""); setFileName(""); }
        }}>確認匯入</button></>}
    </section>
    <form id="card-editor" className="panel deck-tools" onSubmit={e => {
      e.preventDefault();
      if (duplicate || !draft.word.trim() || !draft.meaning.trim()) return;
      const next = cards.slice();
      next[editing < 0 ? cards.length : editing] = { ...cards[editing], word: draft.word.trim(), meaning: draft.meaning.trim(), example: draft.example.trim() };
      change(next);
    }}>
      <h2>{editing < 0 ? "新增單字卡" : "編輯單字卡"}</h2>
      {(["word","meaning","example"] as const).map((key,i) => <input key={key} required={i<2} placeholder={["單字","中文意思","例句（選填）"][i]} value={draft[key]} onChange={e => setDraft({...draft,[key]:e.target.value})}/>)}
      {duplicate && <small>這個單字已在牌組中</small>}
      <div className="deck-actions"><button disabled={duplicate} className="training-chip" data-active="true">{editing < 0 ? "新增" : "儲存修改"}</button>
      {editing >= 0 && <button type="button" onClick={reset}>取消</button>}</div>
    </form>

    {cards.length > 0 && <section className="panel deck-tools"><h2>我的自訂牌組 · {cards.length}</h2>
      {cards.map((c,i) => <div className="deck-actions" key={c.word}><span>{c.word} · {c.meaning}</span>
        <button onClick={() => { setEditing(i); setDraft(c); document.getElementById("card-editor")?.scrollIntoView({block:"center"}); }}>編輯</button>
        <button onClick={() => { if (confirm("刪除「"+c.word+"」？")) change(cards.filter((_,j) => i !== j)); }}>刪除</button></div>)}
    </section>}
  </div>;
}
