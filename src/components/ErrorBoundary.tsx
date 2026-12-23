import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  // Recreate the failed lazy view so retrying re-imports its chunk instead
  // of re-throwing the cached rejected promise. Omit for a reload-only gate.
  onRetry?: () => void;
  label?: string;
};

type State = { failed: boolean; confirmPurge: boolean; online: boolean };

// Last-resort recovery for a poisoned cache (a chunk stored with the
// right MIME type but corrupt/mixed-version bytes): plain reload is
// cache-first and would serve the same bad bytes forever. Deleting only
// this deployment's Cache Storage entries -- the worker names them
// `matcha-english:<scope>:<version>`, and a sibling deployment on the
// same origin has its own scope -- never localStorage, so progress is
// untouched; reloading online refetches a clean shell and the worker's
// offline-pack repair refills lazy chunks. Callers only offer this
// online: purging while offline would throw away chunks that might
// still boot.
// eslint-disable-next-line react/only-export-components -- shared with main.tsx Boot shell
export async function purgeCacheAndReload() {
  try {
    // Prefer the registration's exact scope: BASE_URL resolved against a
    // shell served without the trailing slash (/scope instead of
    // /scope/) yields the origin root, the prefix matches nothing, and
    // the reload serves the same poisoned cache. Path candidates are
    // the fallback when no worker is registered yet.
    const registration = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
    const scope = registration?.scope ?? new URL(import.meta.env.BASE_URL, window.location.href).href;
    const prefixes = registration
      ? [`matcha-english:${scope}:`]
      : [`matcha-english:${scope}:`,
         ...(/\/$/.test(window.location.pathname)
           ? []
           : [`matcha-english:${window.location.origin}${window.location.pathname}/:`])];
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => prefixes.some((prefix) => name.startsWith(prefix)))
      .map((name) => caches.delete(name)));
  } catch { /* Cache Storage unavailable: reload is still the retry */ }
  window.location.reload();
}

// A lazy chunk that cannot load (offline with an incomplete cache, or a
// stale shell after a deploy) must degrade to a retryable panel, never a
// white screen. Styles are inline black-and-gold so the fallback still
// renders even if the CSS chunk itself is the one that failed.
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, confirmPurge: false, online: navigator.onLine };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true, confirmPurge: false, online: navigator.onLine };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[Matcha] view failed to load", error, info.componentStack);
  }

  // The purge button is online-only, but reading navigator.onLine once
  // at render hid it for good when the failure happened offline and
  // connectivity returned while the panel was up -- exactly the
  // tunnel/portal recovery this panel exists for. Track it, but only
  // re-render while failed so the wrapping boundary stays inert.
  private syncOnline = () => {
    if (this.state.failed && this.state.online !== navigator.onLine)
      this.setState({ online: navigator.onLine });
  };

  componentDidMount() {
    window.addEventListener("online", this.syncOnline);
    window.addEventListener("offline", this.syncOnline);
  }

  componentWillUnmount() {
    window.removeEventListener("online", this.syncOnline);
    window.removeEventListener("offline", this.syncOnline);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const button = {
      minHeight: 44, padding: "0 18px", borderRadius: 8, cursor: "pointer",
      font: "inherit", fontWeight: 700, fontSize: 14,
    } as const;
    return (
      <section role="alert" style={{
        display: "grid", gap: 10, justifyItems: "center", textAlign: "center",
        margin: "24px auto", maxWidth: 420, padding: "32px 18px",
        border: "1px solid #c89b3c66", borderRadius: 8,
        background: "#0a1428", color: "#f0e6d2",
        fontFamily: "Inter, 'Noto Sans TC', system-ui, sans-serif",
      }}>
        <p style={{ margin: 0, color: "#e8c778", fontSize: 12, letterSpacing: 2 }}>MATCHA</p>
        <h2 style={{ margin: 0, fontSize: 18 }}>{this.props.label ?? "這個畫面載入失敗"}</h2>
        <p style={{ margin: 0, color: "#a4afc1", fontSize: 13, lineHeight: 1.6 }}>
          可能目前離線、快取不完整，或網站剛更新。你的本機進度沒有遺失，連上網路後重試即可。
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
          {this.props.onRetry && (
            <button type="button" onClick={this.props.onRetry} style={{
              ...button, border: "1px solid #c89b3c", color: "#0a1428",
              background: "linear-gradient(140deg, #f9e1a3, #dfb358 65%, #c89b3c)",
            }}>重試載入</button>
          )}
          <button type="button" onClick={() => window.location.reload()} style={{
            ...button, border: "1px solid #c89b3c66", color: "#f0e6d2", background: "transparent",
          }}>重新載入</button>
          {/* A render throw from poisoned-but-parseable chunk bytes loops
              forever on plain reload (cache-first serves them again);
              the boot-failure shell already offered cache purge, this
              panel -- where such a throw actually lands -- did not. */}
          {this.state.online && (
            <button type="button" onClick={() => {
              if (this.state.confirmPurge) void purgeCacheAndReload();
              else this.setState({ confirmPurge: true });
            }} style={{
              ...button, border: "1px solid #c89b3c66", color: "#f0e6d2", background: "transparent",
            }}>{this.state.confirmPurge ? "確認清除快取並重載（進度不刪）" : "清除離線快取後重載"}</button>
          )}
        </div>
      </section>
    );
  }
}
