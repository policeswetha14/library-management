"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const links = [
  { href: "/admin", label: "Overview", icon: "◫" },
  { href: "/admin/books", label: "Books", icon: "▤" },
  { href: "/admin/members", label: "Members", icon: "♧" },
  { href: "/admin/circulation", label: "Circulation", icon: "⇄" },
  { href: "/admin/fines", label: "Fines", icon: "$" },
  { href: "/admin/history", label: "History", icon: "◷" },
];

export default function AdminFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  return (
    <div className="min-h-screen md:flex">
      <aside className="bg-ink px-5 py-6 text-white md:fixed md:inset-y-0 md:flex md:w-64 md:flex-col">
        <Link href="/" className="flex items-center gap-3 px-2">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#d7e5d7] text-lg text-moss">L</span>
          <span><span className="block font-semibold">Leaf &amp; Lore</span><span className="text-xs text-white/55">Library desk</span></span>
        </Link>
        <p className="mb-3 mt-10 px-3 text-[10px] font-bold uppercase tracking-[.2em] text-white/40">Workspace</p>
        <nav className="flex gap-1 overflow-x-auto md:flex-col">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className={`flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${path === link.href ? "bg-white/12 text-white" : "text-white/65 hover:bg-white/8 hover:text-white"}`}>
              <span className="w-5 text-center text-base">{link.icon}</span>{link.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto hidden border-t border-white/10 pt-5 md:block">
          <Link href="/member" className="block rounded-lg px-3 py-2 text-sm text-white/60 hover:bg-white/10 hover:text-white">Member portal ↗</Link>
          <button onClick={() => { sessionStorage.removeItem("library-token"); router.push("/login"); }} className="mt-2 w-full rounded-lg px-3 py-2 text-left text-sm text-white/60 hover:bg-white/10 hover:text-white">Sign out</button>
        </div>
      </aside>
      <main className="min-h-screen flex-1 p-5 md:ml-64 md:p-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
