# 我的收藏博物館

個人收藏品展示與管理網站，使用 React、TypeScript、Tailwind CSS、Next.js App Router 相容路由與 Vinext，部署於 GPT Sites。結構化資料存放在 Sites D1，圖片存放在 Sites R2。

本專案不使用 Firebase，也不再依賴 Supabase、Prisma、Vercel Blob、Vercel 部署或外部 OpenAI API。

## 功能

- 公開收藏館：訪客不需登入即可瀏覽首頁、分類、收藏卡片與詳細頁。
- 搜尋與篩選：可依關鍵字、標籤、年份與收藏狀態篩選。
- 收藏管理：收藏擁有者可新增、編輯、刪除收藏品與上傳多張圖片。
- 分類與設定：可管理分類、常用標籤、品牌與收藏狀態。
- Possible Match：依名稱、分類、品牌、系列、型號、年份及 64-bit 圖片 hash 提示可能相同的既有收藏，不會阻止新增。
- 安全搬移：可重試匯入備份，圖片寫入 R2 前會驗證 SHA-256 校驗碼。

## 技術架構

- App：Vinext + React 19 + TypeScript
- UI：Tailwind CSS
- Database：GPT Sites D1
- Image Storage：GPT Sites R2
- Schema：Drizzle ORM schema 與 SQL migrations
- Auth：Sites 提供的 Sign in with ChatGPT
- Validation：Zod
- Tests：Vitest + Cloudflare Workers test pool

## 本機啟動

需要 Node.js 22 以上版本。

```bash
npm install
npm run db:migrate:local
npm run dev
```

開啟 `http://localhost:3000`。本機的 D1 與 R2 狀態存放在 `.wrangler/`，不會提交到 Git。

## Sites bindings

正式環境由 `.openai/hosting.json` 宣告兩個 binding：

- `DB`：D1 收藏資料庫
- `IMAGES`：R2 收藏圖片儲存區

資料結構定義在 `db/schema.ts`，SQL migration 位於 `drizzle/`。修改 schema 後執行：

```bash
npm run db:generate
```

## 管理者登入

公開展示頁不要求登入。進入 `/admin/items/new`、`/admin/categories`、`/admin/settings` 或所有寫入 API 時，Sites 會要求使用 ChatGPT 登入。

第一次部署時：

1. 開啟 `/admin/owner-setup` 並使用預定的收藏擁有者 ChatGPT 帳號登入。
2. 取得該站提供的穩定使用者 ID。
3. 在 Sites 的私密環境變數設定 `OWNER_USER_ID`。
4. 重新部署同一版本，使設定生效。

伺服器會逐次比對可信任的 `oai-authenticated-user-id`。未登入請求回傳 `401`，其他已登入帳號回傳 `403`。請勿把真實使用者 ID 寫入 GitHub。

## 搬移 36 筆既有收藏

Supabase 專案因免費方案同時啟用專案數上限而無法恢復，舊站 API 也無法讀取。因此備份依照收藏擁有者先前指定的本機來源重建：

- `照片/寶可夢`：27 張
- `照片/超級瑪利歐`：9 張
- `照片研究資料` 匯出的兩份 CSV：36 筆簡介

建立本機備份：

```bash
npm run migration:local -- "完整路徑/照片"
```

輸出位於被 Git 忽略的 `outputs/sites-migration/`，包含 `manifest.json` 與 36 張圖片；清單包含原本的寶可夢、超級瑪利歐，以及新增的空白「多美小汽車」分類。登入正式站的 `/admin/migration` 後選擇清單與圖片，即可分批匯入。匯入會保留分類、名稱、品牌、系列、型號、研究簡介、標籤、圖片 hash 與圖片；同一份備份可安全重跑。完成後會逐筆核對數量、ID、欄位、標籤關聯、重複連結、圖片是否存在及 SHA-256 校驗碼；全部相符前不要停用舊網站。

如舊 Supabase 專案日後恢復，可使用唯讀來源匯出：

```bash
npm run export:legacy
```

舊站無法提供的 UUID 與原始資料庫建立時間，會以可重複產生的 ID 與照片時間替代。

## Possible Match 規則

- 名稱相似：35
- 分類相同：15
- 品牌相同：10
- 系列相同：15
- 型號 / 商品碼相同：20
- 圖片 hash 相似：25
- 年份相同：5

分數最高為 100。90 分以上為高度可能已收藏，70–89 分建議確認，50–69 分為低度相似，50 分以下通常視為新收藏。判斷只提供建議，收藏擁有者仍可新增並連結重複收藏。

## 驗證

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

完整驗證包含 D1 CRUD、R2 上傳與孤立圖片清理、管理者授權、Possible Match、可重試搬移、圖片校驗、Vinext production build，以及桌面與手機瀏覽器檢查。

## 部署

部署由 GPT Sites 管理。`.openai/hosting.json` 只保存 Sites 專案 ID 與 binding 名稱；`OWNER_USER_ID` 由 Sites 私密環境變數管理。每次部署前必須完成驗證、提交並推送完全相同的原始碼，再建立 Sites 版本。

初次搬移完成並核對 2 個分類、36 筆收藏、36 張可讀圖片前，保留既有 Vercel 與 Supabase 資源。停用或刪除舊服務需要另一次明確確認。
