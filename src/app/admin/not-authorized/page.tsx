import Link from "next/link";

export default function NotAuthorizedPage() {
  return (
    <main className="min-h-screen bg-[#faf8f3] px-4 py-12">
      <section className="mx-auto max-w-xl rounded-[8px] border border-stone-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-red-700">沒有管理權限</p>
        <h1 className="mt-2 text-2xl font-semibold text-stone-950">這個帳號只能參觀收藏館</h1>
        <p className="mt-4 leading-7 text-stone-600">
          收藏品的新增、編輯、刪除與圖片上傳只開放給收藏擁有者。
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/" className="rounded-[8px] bg-stone-950 px-4 py-2 text-sm text-white">
            返回收藏館
          </Link>
          <Link
            href="/signout-with-chatgpt?return_to=/"
            className="rounded-[8px] border border-stone-300 bg-white px-4 py-2 text-sm text-stone-700"
          >
            登出 ChatGPT
          </Link>
        </div>
      </section>
    </main>
  );
}
