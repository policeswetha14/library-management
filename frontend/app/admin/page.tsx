"use client";

import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { DashboardStats } from "@/types";
import { Notice, PageTitle } from "@/components/Notice";

interface Activity { issue_id: string; book: string; member: string; action: string; at: string }

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([api<DashboardStats>("/dashboard/statistics"), api<{ items: Activity[] }>("/dashboard/recent-activities")])
      .then(([summary, recent]) => { setStats(summary); setActivities(recent.items); })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load dashboard"));
  }, []);
  const tiles = stats ? [
    { title: "Books in collection", value: stats.total_books, note: `${stats.total_titles} unique titles`, color: "bg-[#e9f0e9]" },
    { title: "Available to borrow", value: stats.available_books, note: "Copies currently on shelves", color: "bg-[#f3ede0]" },
    { title: "Active members", value: stats.total_members, note: "Registered and active", color: "bg-[#eaf0f1]" },
    { title: "Currently issued", value: stats.currently_issued, note: `${stats.overdue_books} overdue`, color: "bg-[#f5e9e6]" },
  ] : [];
  return <>
    <PageTitle title="Good morning, librarian." description="A clear view of what is happening across your library." action={<span className="rounded-full border border-line bg-white px-3 py-2 text-xs text-slate-500">● Live database</span>}/>
    <Notice error={error}/>
    {!stats && !error ? <div className="rounded-xl border border-line bg-white p-8 text-sm text-slate-500">Loading library activity…</div> : null}
    {stats && <>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((tile) => <article key={tile.title} className="rounded-2xl border border-white bg-white p-5 shadow-card"><div className="flex items-start justify-between"><p className="text-sm text-slate-500">{tile.title}</p><span className={`h-8 w-8 rounded-lg ${tile.color}`}/></div><p className="mt-4 text-3xl font-semibold tracking-tight">{tile.value.toLocaleString()}</p><p className="mt-1 text-xs text-slate-500">{tile.note}</p></article>)}
      </section>
      <section className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_.8fr]">
        <div className="overflow-hidden rounded-2xl border border-line bg-white">
          <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h2 className="font-semibold">Recent circulation</h2><p className="mt-1 text-xs text-slate-500">Latest checkouts and returns</p></div><span className="text-xs text-moss">Updated now</span></div>
          {activities.length ? <div className="overflow-x-auto"><table><thead><tr><th>Activity</th><th>Book</th><th>Member</th><th>Date</th></tr></thead><tbody>{activities.map((item) => <tr key={item.issue_id}><td><span className={`rounded-full px-2.5 py-1 text-xs ${item.action === "returned" ? "bg-[#e8f1e8] text-moss" : "bg-[#f7f0df] text-[#927332]"}`}>{item.action}</span></td><td className="font-medium text-ink">{item.book}</td><td>{item.member}</td><td>{new Date(item.at).toLocaleDateString()}</td></tr>)}</tbody></table></div> : <p className="p-8 text-sm text-slate-500">No circulation activity yet.</p>}
        </div>
        <div className="rounded-2xl bg-ink p-6 text-white"><p className="text-xs uppercase tracking-[.15em] text-white/55">Fine balance</p><p className="mt-3 text-4xl font-semibold">{Number(stats.outstanding_fines).toFixed(2)}</p><p className="mt-2 text-sm text-white/60">Outstanding across all member accounts</p><div className="my-6 h-px bg-white/15"/><p className="text-sm text-white/65">Overdue books</p><p className="mt-1 text-2xl font-semibold">{stats.overdue_books}</p><p className="mt-5 text-xs leading-5 text-white/45">Loan periods and daily fine rates are managed through backend environment settings.</p></div>
      </section>
    </>}
  </>;
}
