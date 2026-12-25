# V2.6 英文訓練器雲端設定

沒有環境變數也能用訪客模式離線練習。以下設定只供日後上線使用。

## 獨立專案與資料庫

1. 在 Supabase 建立**全新的英文訓練器專用 Free 專案**。不可沿用任何其他業務的專案、金鑰或資料表。先核對專案名稱和 ref。
2. 在新專案的 SQL Editor 執行完整的 [001_toeic_app_schema.sql](../supabase/migrations/001_toeic_app_schema.sql)。確認四張表均已啟用 RLS。用戶只能管理自己的檔案和存檔，回報與分析僅供前端新增。管理端查閱需使用受控的 Dashboard 或後端。
3. 在 Authentication 的 URL 設定將 Site URL 設為正式首頁。Redirect URLs 加入 `https://matcha66ouo.github.io/matcha-lol-english-web/`、`http://localhost:5173/` 及實際使用的其他入口（例如含 `index.html` 的完整路徑）。前端回跳保留目前網址的 origin 和 pathname。

## 登入方式

- **Email**　啟用 Email 登入與註冊，OTP 設為六位數。將 Magic Link 和註冊確認郵件範本改成「你的登入驗證碼為 {{ .Token }}」。正式寄送前設定 SMTP，檢查寄送限制及驗證碼有效期。
- **Google**　在 Google Cloud 設定 OAuth 同意畫面，建立網頁應用程式 OAuth Client。授權重新導向 URI 填入新專案供應商頁面顯示的 `https://<NEW_PROJECT_REF>.supabase.co/auth/v1/callback`，將 Client ID 和 Secret 填入 Supabase 的 Google Provider 並啟用。
- **Apple**　需 Apple Developer 會員。在 Apple Developer 啟用 Sign in with Apple，關聯 App ID 和 Services ID，登記新專案的 Supabase 網域及上述 callback 作為 Return URL。建立私鑰，以 Team ID、Key ID 和私鑰產生 client secret，將 Services ID 和 secret 填入 Apple Provider。到期前輪替，私鑰不得放入前端。

## 建置與上線

複製 `.env.example` 為本機 `.env`，填入新專案的 HTTPS URL 和公開 publishable 或 anon key，重新執行 `npm run dev`。Vite 會把 VITE_ 變數編入公開檔案，**絕不可填入 service role、secret key 或 OAuth 密鑰**。

可在具備上述環境變數的環境執行 `npm ci`、`npm run build` 並發布 dist。此儲存庫尚無 Pages workflow。日後如使用 GitHub Actions，在 Settings → Secrets and variables → Actions 新增同名 Secrets，於 Pages workflow 的建置步驟設定

```yaml
- run: npm run build
  env:
    VITE_SUPABASE_URL: ${{ secrets.VITE_SUPABASE_URL }}
    VITE_SUPABASE_ANON_KEY: ${{ secrets.VITE_SUPABASE_ANON_KEY }}
```

更換金鑰後需重新建置。上線前使用兩個測試帳號驗證資料隔離，用兩台裝置驗證合併、離線重連和回報去重。公開寫入端點另需監控濫用、用量和保存期限。

## 資料與刪除

- 登入會合併本機與雲端存檔，包含玩家名稱、自訂卡片和回報備註。未完成的題目與計時留在原裝置。登出保留本機進度。共用裝置換帳號前請先備份並清除網站資料，以免合併到其他帳號。
- 匿名使用分析預設開啟，可在「戰績 → 設定 → 帳號與隱私 → 隱私與帳號管理」關閉並清空待傳紀錄。最多暫存 200 筆，每批 25 筆。事件不附帳號 ID、玩家名稱、回報文字、錯誤原文或堆疊，只附隨機工作階段代碼、序號、版本及錯誤類型。已送出的匿名事件無法按帳號追溯。網站隱私政策應說明用途、保存期限與聯絡方式。
- **開放登入前必須部署** [delete-account](../supabase/functions/delete-account/index.ts) 至同一個新專案。函式從伺服器環境讀取 SUPABASE_URL、SUPABASE_SERVICE_ROLE_KEY，以 Auth 驗證呼叫者的 Bearer token，只刪除該使用者。確認閘道 JWT 設定與專案簽章相容，並測試無效 token 會遭拒。
- 使用者在「戰績 → 設定 → 帳號與隱私 → 刪除帳號與所有資料」輸入「刪除」後，前端先呼叫 delete_user_cloud_data() 清除該帳號的應用資料，再呼叫函式刪除 auth.users，成功後登出並清除本機存檔、備份、同步資訊與分析佇列。只有 RPC 無法刪除登入身分。函式失敗時會暫停同步，修復後可重試。其他裝置的本機副本須分別清除。商店送審前另備可公開存取的刪除申請頁面與客服流程。
