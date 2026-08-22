# 我的收藏博物館

個人收藏品展示與管理網站，使用 React、TypeScript、Tailwind CSS、Next.js App Router 相容路由與 Vinext，部署於 GPT Sites。結構化資料存放在 Sites D1，圖片存放在 Sites R2。

本專案不使用 Firebase，也不再依賴 Supabase、Prisma、Vercel Blob 或 Vercel 部署。手機批量新增與「辨識是否已經擁有」會透過受管理密碼保護的伺服器端 OpenAI API；API key 不會送到瀏覽器。

正式網站：https://mike-lin-collection-museum.mike-lin1987.chatgpt.site

目前正式站已有 3 個分類、36 筆收藏與 36 張主圖片：寶可夢 27 筆、超級瑪利歐 9 筆，以及空白的多美小汽車分類。搬移完成後已核對數量、欄位、關聯與圖片校驗碼，差異為 0。

## 功能

- 公開收藏館：訪客不需登入即可瀏覽首頁、分類、收藏卡片與詳細頁。
- 搜尋與篩選：可依關鍵字、標籤、年份與收藏狀態篩選。
- 收藏管理：既有非 AI 管理功能維持原有存取方式；付費 AI 辨識工具另以管理密碼和裝置工作階段保護。
- 手機 AI 辨識：可將最多 20 張照片放入一個既有分類，縮放為最長邊 2048px 的 JPEG，逐張辨識並保存為待補資料收藏。
- 擁有確認：可直接開啟手機相機或從相簿選圖，比對最多 3 個可能已擁有的收藏；照片與結果不留存。
- 分類與設定：可管理分類、常用標籤、品牌與收藏狀態。
- Possible Match：依名稱、分類、品牌、系列、型號、年份及 64-bit 圖片 hash 提示可能相同的既有收藏，不會阻止新增。
- 安全搬移：可重試匯入備份，圖片寫入 R2 前會驗證 SHA-256 校驗碼。

## 技術架構

- App：Vinext + React 19 + TypeScript
- UI：Tailwind CSS
- Database：GPT Sites D1
- Image Storage：GPT Sites R2
- Schema：Drizzle ORM schema 與 SQL migrations
- Access：公開瀏覽；AI 辨識需管理密碼建立的安全裝置工作階段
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

## 管理與 AI 存取

公開收藏館不要求登入。付費的批量辨識、單張擁有確認及重新辨識端點，必須先用管理密碼建立 HttpOnly、Secure、SameSite 裝置工作階段；登入失敗會在 Worker 邊界限流。`OPENAI_API_KEY`、`AI_MANAGEMENT_PASSWORD` 與 `AI_SESSION_SECRET` 僅能設定在伺服器端環境，不得提交到 Git。

## 圖片上傳

- 每張圖片上限為 10 MB。
- 支援 JPEG、PNG、WebP 與 GIF。
- 主圖片、附圖與搬移圖片都套用相同限制。
- 圖片 hash 只用於尋找可能相同的收藏，無法自動判斷收藏分類；新增收藏時仍需手動選擇分類。

## 搬移 36 筆既有收藏

Supabase 專案因免費方案同時啟用專案數上限而無法恢復，舊站 API 也無法讀取。因此備份依照收藏擁有者先前指定的本機來源重建：

- `照片/寶可夢`：27 張
- `照片/超級瑪利歐`：9 張
- `照片研究資料` 匯出的兩份 CSV：36 筆簡介

建立本機備份：

```bash
npm run migration:local -- "完整路徑/照片"
```

輸出位於被 Git 忽略的 `outputs/sites-migration/`，包含 `manifest.json` 與 36 張圖片；清單包含原本的寶可夢、超級瑪利歐，以及新增的空白「多美小汽車」分類。進入正式站的 `/admin/migration` 後選擇清單與圖片，即可分批匯入。匯入會保留分類、名稱、品牌、系列、型號、研究簡介、標籤、圖片 hash 與圖片；同一份備份可安全重跑。完成後會逐筆核對數量、ID、欄位、標籤關聯、重複連結、圖片是否存在及 SHA-256 校驗碼。本次正式搬移已完成全部核對。

舊站無法提供的 UUID 與原始資料庫建立時間，會以可重複產生的 ID 與照片時間替代。

搬移與核對完成後，原本的 Vercel `collection-display` 與 Supabase `Collection Display` 專案已於 2026-08-11 永久刪除。GitHub repository 與 GPT Sites 正式站不受影響。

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

第一次在本機執行瀏覽器測試前，先安裝 Chromium 與 WebKit：

```bash
npm run test:e2e:install
```

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

完整驗證包含 D1 CRUD、公開寫入、R2 上傳與孤立圖片清理、Possible Match、可重試搬移、圖片校驗、Vinext production build，以及 Android Chromium 與 iPhone WebKit 的手機相機流程。GitHub CI 會使用 Playwright 官方建議的 `--with-deps` 安裝瀏覽器與 Linux 系統套件。

## 部署

部署由 GPT Sites 管理。`.openai/hosting.json` 只保存 Sites 專案 ID 與 binding 名稱。每次部署前必須完成驗證、提交並推送完全相同的原始碼，再建立 Sites 版本。

目前正式站的存取模式為公開。舊 Vercel 與 Supabase 專案已刪除，不應再加入相關環境變數或部署步驟。
