# 我的收藏博物館

個人收藏品展示與管理網站，使用 Next.js App Router、TypeScript、Tailwind CSS、Prisma、Postgres 與 Vercel Blob。第一版不使用 Firebase，也不串接外部 AI API。

## 功能

- 首頁分類入口：顯示分類封面、收藏數量與最新收藏品。
- 分類展示頁：卡片式 grid，支援關鍵字、標籤、年份與狀態篩選。
- 收藏品詳細頁：主照片、附圖、完整欄位、標籤與重複收藏來源。
- 管理頁：新增/編輯收藏品、上傳圖片、分類管理、常用設定、重複檢查。
- 重複判斷：文字相似度與 64-bit image hash，只提示可能相同，不阻止新增。
- 匯入腳本：可匯入目前 `照片/寶可夢` 與 `照片/超級瑪利歐` 內的圖片，目前以實際存在的 36 張為準。

## 本機啟動

```bash
npm install
cp .env.example .env.local
npm run db:generate
npm run dev
```

開啟 `http://localhost:3000`。

## 設定 Postgres

建議使用 Vercel Marketplace 建立 Neon Postgres，或自行建立 Neon/Supabase Postgres。

1. 建立 Postgres database。
2. 將連線字串填入 `.env.local` 的 `DATABASE_URL`。
3. 產生 Prisma Client 並建立資料表：

```bash
npm run db:generate
npm run db:migrate
```

部署環境使用：

```bash
npm run db:deploy
```

## 設定 Vercel Blob

1. 在 Vercel 專案中新增 Blob store。
2. 將 `BLOB_READ_WRITE_TOKEN` 加入 `.env.local` 與 Vercel Environment Variables。
3. 圖片會透過 `/api/upload` 或 `scripts/import-photos.ts` 上傳到 Vercel Blob。

## 管理登入

在 `.env.local` 設定：

```bash
ADMIN_PASSWORD="your-password"
ADMIN_SESSION_SECRET="a-long-random-secret"
```

管理頁位於：

- `/admin/items/new`
- `/admin/categories`
- `/admin/settings`

## 匯入目前照片

工作區內的照片來源：

```txt
照片/
  寶可夢/
  超級瑪利歐/
```

目前匯入來源以 `照片` 資料夾中實際存在的 36 張圖片為準。

確認 `.env.local` 已有 `DATABASE_URL` 與 `BLOB_READ_WRITE_TOKEN` 後執行：

```bash
npm run import:photos
```

匯入規則：

- 資料夾名稱會建立為分類。
- 檔名會轉為收藏品名稱。
- `寶可夢` 預設品牌為 `Pokemon Center`。
- `超級瑪利歐` 預設品牌為 `Nintendo`。
- 圖片會上傳到 Vercel Blob，並寫入 `imageHash`。

## 重複收藏規則

最高分數 capped at 100：

- 名稱相似：35
- 分類相同：15
- 品牌相同：10
- 系列相同：15
- 型號 / 商品碼相同：20
- 圖片 hash 相似：25
- 年份相同：5

分數說明：

- 90 分以上：高度可能已收藏
- 70 到 89 分：可能相似，建議確認
- 50 到 69 分：低度相似
- 50 分以下：通常視為新收藏

## 部署到 Vercel

1. 將專案推到 GitHub。
2. 在 Vercel Import Project。
3. 設定 Environment Variables：

```txt
DATABASE_URL
BLOB_READ_WRITE_TOKEN
ADMIN_PASSWORD
ADMIN_SESSION_SECRET
```

4. 在 Vercel 部署前確認資料庫 migration 已執行：

```bash
npm run db:deploy
```

5. 部署：

```bash
vercel --prod
```

## 檢查

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

## AI 已收藏檢查

第一版只做「這張照片是否已經存在於我的收藏資料庫」檢查，不做商品網路研究、不呼叫
OpenAI web_search，也不讓 AI 自動新增或修改收藏品。

需要的環境變數：

```bash
OPENAI_API_KEY=""
AI_MODEL="gpt-4.1-mini"
```

本機與 Vercel 都可以先讓 `OPENAI_API_KEY` 留空；管理頁會顯示設定提示，API 會回傳
`OPENAI_NOT_CONFIGURED`，不會讓網站崩潰。要正式使用時，請在 `.env.local` 與 Vercel
Environment Variables 加入 OpenAI API key。

管理流程：

1. 到 `/admin/ai-identify` 上傳照片，或貼上已在 Vercel Blob 的圖片 URL。
2. 選擇要限定的分類，或使用全部分類。
3. 系統建立 `aiRecognitionRuns`，呼叫 OpenAI vision 讀取照片特徵。
4. 系統立刻用 AI 候選特徵與資料庫 items 比對，儲存相似分數與原因。
5. 到 `/admin/ai-review/[recognitionRunId]` 查看是否可能已經收藏，以及最接近的既有收藏品連結。

限制：

- AI 結果只作為是否已收藏的提示，不會自動覆蓋或新增既有收藏。
- 圖片仍然先走既有 `/api/upload` 上傳到 Vercel Blob。
- 商品官方資料、網路搜尋、來源引用與 product research tables 延後到下一版。
