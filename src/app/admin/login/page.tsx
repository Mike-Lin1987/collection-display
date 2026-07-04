import { loginAction } from "./actions";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#faf8f3] px-4">
      <form action={loginAction} className="w-full max-w-sm rounded-[8px] border border-stone-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-stone-950">管理登入</h1>
        <p className="mt-2 text-sm leading-6 text-stone-500">
          請輸入 `ADMIN_PASSWORD` 設定的管理密碼。
        </p>
        <label className="mt-6 block space-y-2">
          <span className="text-sm font-medium text-stone-700">密碼</span>
          <input
            name="password"
            type="password"
            required
            className="h-11 w-full rounded-[8px] border border-stone-200 px-3 outline-none focus:border-amber-500"
          />
        </label>
        {params.error ? <p className="mt-3 text-sm text-red-600">密碼不正確。</p> : null}
        <button type="submit" className="mt-6 h-11 w-full rounded-[8px] bg-stone-950 text-white">
          登入
        </button>
      </form>
    </main>
  );
}
