import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Cloud,
  CloudOff,
  ShieldCheck,
  RefreshCw,
  LogOut,
  Trash2,
  Mail,
  X,
  ChartNoAxesCombined,
  ChevronRight,
  ShieldAlert,
} from "lucide-react";
import { Action, SectionTitle } from "./ui";
import { openModal } from "./modal";
import { enabled, setAnalytics } from "../services/analyticsService";
import { isCloudConfigured } from "../services/supabaseClient";
import { snapshot, subscribe, login, logout, sync, deleteAccount, deleteGuestData, hint } from "../services/authSyncService";
import "./account.css";

function ProviderMark({ method }: { method: "google" | "apple" }) {
  return method === "google" ? (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48">
      <path fill="#4285F4" d="M46.98 24.55c0-1.64-.16-3.22-.42-4.73H24v8.96h12.94a11.1 11.1 0 0 1-4.8 7.2v5.97h7.73c4.52-4.17 7.11-10.32 7.11-17.4Z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.91-2.15 15.87-6.05l-7.73-5.97c-2.15 1.44-4.91 2.29-8.14 2.29-6.25 0-11.55-4.22-13.45-9.91H2.57v6.15A24 24 0 0 0 24 48Z" />
      <path fill="#FBBC05" d="M10.55 28.36a14.5 14.5 0 0 1 0-8.72v-6.15H2.57a24 24 0 0 0 0 21.02Z" />
      <path fill="#EA4335" d="M24 9.73c3.52 0 6.68 1.2 9.16 3.58l6.87-6.87A23 23 0 0 0 24 0 24 24 0 0 0 2.57 13.49l7.98 6.15C12.45 13.95 17.75 9.73 24 9.73Z" />
    </svg>
  ) : (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="#fff9eb">
      <path d="M17.05 12.54c.03 3.61 3.16 4.81 3.2 4.83-.03.08-.5 1.71-1.65 3.39-.99 1.45-2.02 2.9-3.64 2.93-1.59.03-2.1-.94-3.92-.94s-2.39.91-3.89.97c-1.56.06-2.75-1.57-3.75-3.01C1.36 17.76-.2 12.37 1.89 8.73c1.04-1.81 2.9-2.96 4.92-2.99 1.54-.03 2.99 1.03 3.93 1.03s2.7-1.28 4.56-1.09c.78.03 2.97.32 4.38 2.38-.11.07-2.66 1.55-2.63 4.48ZM14.06 3.73C14.89 2.72 15.45 1.32 15.3 0c-1.2.05-2.65.8-3.51 1.8-.77.89-1.45 2.32-1.27 3.61 1.34.1 2.71-.67 3.54-1.68Z" transform="translate(1.4)" />
    </svg>
  );
}

function AccountDialog({ erase, close }: { erase: boolean; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { message, busy, user } = useSyncExternalStore(subscribe, snapshot);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const configured = isCloudConfigured();
  useEffect(() => openModal(ref.current), []);
  return (
    <dialog
      ref={ref}
      className="backup-dialog panel framed cloud-dialog"
      aria-labelledby="account-title"
      onCancel={close}
    >
      <header>
        <h2 id="account-title">{erase ? (user ? "永久刪除帳號與資料" : "永久刪除本機資料") : "登入與跨裝置同步"}</h2>
        <button className="icon-button" aria-label="關閉" onClick={close}>
          <X size={18} />
        </button>
      </header>
      {erase ? (
        <>
          <p className="cloud-warning">
            <ShieldAlert size={20} />{" "}
            {user
              ? "將永久刪除登入帳號、雲端存檔、題目回報及此裝置的進度與備份。其他裝置的本機副本需個別清除。此操作無法復原。"
              : "將永久刪除此裝置的遊戲進度、備份、隔離存檔、同步資訊與待傳分析紀錄。此操作無法復原。"}
          </p>
          <label>
            輸入「刪除」以確認
            <input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
          </label>
          <Action
            className="action-danger"
            disabled={busy || code !== "刪除"}
            onClick={() => {
              setSubmitted(true);
              if (user) void deleteAccount(code);
              else deleteGuestData(code);
            }}
          >
            <Trash2 size={16} />
            永久刪除
          </Action>
        </>
      ) : (
        <>
          <p>登入後會合併本機與雲端進度，並同步玩家名稱、自訂單字卡與題目回報內容。請勿填入敏感資訊。</p>
          {!configured && (
            <p className="cloud-hint" role="status">
              {hint}
            </p>
          )}
          <div className="cloud-pair">
            {(["google", "apple"] as const).map((method) => (
              <Action
                key={method}
                disabled={busy || !configured}
                onClick={() => {
                  setSubmitted(true);
                  void login(method);
                }}
              >
                <ProviderMark method={method} />
                {method === "google" ? "Google" : "Apple"}
              </Action>
            ))}
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSubmitted(true);
              if ((await login("email", email.trim(), sent ? code : "")) && !sent) setSent(true);
            }}
          >
            <label>
              Email 信箱
              <input
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                required
                disabled={sent}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            {sent && (
              <label>
                六位數驗證碼
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  pattern="[0-9]{6}"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </label>
            )}
            <Action type="submit" disabled={busy || !configured} className="action-primary">
              <Mail size={16} />
              {sent ? "驗證並登入" : "寄送 Email 驗證碼"}
            </Action>
            {sent && (
              <Action
                onClick={() => {
                  setSent(false);
                  setCode("");
                }}
              >
                更換信箱或重新寄送
              </Action>
            )}
          </form>
        </>
      )}
      {submitted && message && (!user || erase) && <p role="status">{message}</p>}
    </dialog>
  );
}
export function AccountCard() {
  const { user, last, busy, message } = useSyncExternalStore(subscribe, snapshot);
  const [dialog, setDialog] = useState<"login" | "delete" | "guest">();
  const [analytics, toggle] = useState(enabled);
  const [failed, setFailed] = useState(false);
  const configured = isCloudConfigured();
  return (
    <section className="panel profile-section cloud-card">
      <SectionTitle title="帳號與雲端同步" icon={<Cloud size={19} />} />
      <div className="cloud-crest">
        <span>{user ? <ShieldCheck /> : <CloudOff />}</span>
        <div>
          <strong>
            {user
              ? busy
                ? "雲端處理中…"
                : last && !message
                  ? "已登入・雲端已同步"
                  : message === "已登入・雲端已同步"
                    ? message
                    : "已登入"
              : "本機訪客模式"}
          </strong>
          <small>
            {user
              ? user.email || user.app_metadata.provider
              : configured
                ? "登入後即可跨裝置接續練習"
                : "雲端待啟用（待填入專案金鑰）"}
          </small>
          {user && last && <small>上次同步　{new Date(last).toLocaleString("zh-TW")}</small>}
        </div>
      </div>
      {message && message !== "已登入・雲端已同步" && (
        <p className="panel-note" role="status">
          {message}
        </p>
      )}
      {user ? (
        <div className="cloud-pair">
          <Action disabled={busy} className="action-primary" onClick={() => void sync()}>
            <RefreshCw size={15} />
            立即同步
          </Action>
          <Action
            disabled={busy}
            onClick={() => {
              setDialog(undefined);
              void logout();
            }}
          >
            <LogOut size={15} />
            登出
          </Action>
        </div>
      ) : (
        <Action className="action-primary" onClick={() => setDialog("login")}>
          <Cloud size={17} />
          登入／跨裝置同步
          <ChevronRight size={15} />
        </Action>
      )}
      <h3>隱私與帳號管理</h3>
      <button
        className="cloud-switch"
        role="switch"
        aria-checked={analytics}
        onClick={() => {
          const ok = setAnalytics(!analytics);
          setFailed(!ok);
          if (ok) toggle(!analytics);
        }}
      >
        <ChartNoAxesCombined size={17} />
        匿名使用分析
        <i />
      </button>
      <small>
        {failed ? "無法儲存偏好設定，請確認瀏覽器權限。" : "僅記錄操作與錯誤類型。關閉後會清除待傳紀錄。"}
      </small>
      {user && <small>登出後保留本機進度，下次登入會與該帳號合併。</small>}
      <Action className="action-danger" disabled={busy} onClick={() => setDialog(user ? "delete" : "guest")}>
        <Trash2 size={15} />
        {user ? "刪除帳號與所有資料" : "刪除所有資料"}
      </Action>
      {dialog && (dialog === "delete" ? user : !user) && (
        <AccountDialog erase={dialog !== "login"} close={() => setDialog(undefined)} />
      )}
    </section>
  );
}
