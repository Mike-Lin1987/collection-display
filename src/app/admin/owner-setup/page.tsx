import Link from "next/link";
import { redirect } from "next/navigation";
import { getChatGPTUser, getConfiguredOwnerId } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function OwnerSetupPage() {
  const user = await getChatGPTUser();
  if (!user) return redirect("/signin-with-chatgpt?return_to=/admin/owner-setup");
  if (getConfiguredOwnerId()) return redirect("/admin/items/new");

  return (
    <main className="min-h-screen bg-[#faf8f3] px-4 py-12">
      <section className="mx-auto max-w-xl rounded-[8px] border border-stone-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-amber-700">管理者設定</p>
        <h1 className="mt-2 text-2xl font-semibold text-stone-950">尚未指定收藏擁有者</h1>
        <p className="mt-4 leading-7 text-stone-600">
          你已使用 ChatGPT 登入。部署完成時，系統會把這個帳號設為唯一可管理收藏館的人。
        </p>
        <div className="mt-5 rounded-[8px] bg-stone-50 p-4">
          <p className="text-xs text-stone-500">目前登入帳號</p>
          <p className="mt-1 break-all font-medium text-stone-900">
            {user.fullName || user.email || user.id}
          </p>
          <p className="mt-3 break-all font-mono text-xs text-stone-500" data-owner-user-id>
            {user.id}
          </p>
        </div>
        <Link href="/" className="mt-6 inline-flex text-sm font-medium text-stone-700 underline">
          返回收藏館
        </Link>
      </section>
    </main>
  );
}
