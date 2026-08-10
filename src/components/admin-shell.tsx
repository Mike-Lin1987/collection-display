import Link from "next/link";
import { Box, Folder, LogOut, Settings } from "lucide-react";

const links = [
  { href: "/admin/items/new", label: "新增收藏品", icon: Box },
  { href: "/admin/categories", label: "分類管理", icon: Folder },
  { href: "/admin/settings", label: "常用設定", icon: Settings },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-stone-50">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/" className="text-lg font-semibold text-stone-950">
            我的收藏博物館
          </Link>
          <nav className="flex flex-wrap items-center gap-2" aria-label="收藏管理">
            {links.map((link) => {
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="inline-flex items-center gap-2 rounded-[8px] px-3 py-2 text-sm text-stone-700 transition hover:bg-stone-100"
                >
                  <Icon className="h-4 w-4" />
                  {link.label}
                </Link>
              );
            })}
            <Link
              href="/signout-with-chatgpt?return_to=/"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-stone-600 transition hover:bg-stone-100"
              title="登出 ChatGPT"
              aria-label="登出 ChatGPT"
            >
              <LogOut className="h-4 w-4" />
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
