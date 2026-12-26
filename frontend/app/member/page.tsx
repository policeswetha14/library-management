"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { Notice } from "@/components/Notice";

interface MemberInfo { id: string; full_name: string; email: string }
interface MemberIssue { id: string; book: string; author: string; issue_date: string; due_date: string; status: string }
interface MemberData { member: MemberInfo; issues: MemberIssue[]; outstanding_fines: number }

export default function MemberDashboard() {
  const [data, setData] = useState<MemberData | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<MemberData>("/dashboard/member").then(setData).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load member dashboard")); }, []);
  return <main className="min-h-screen bg-cream px-5 py-8 md:px-10"><div className="mx-auto max-w-5xl">
    <div className="mb-10 flex items-center justify-between"><Link href="/" className="font-semibold">Leaf &amp; Lore</Link><button onClick={() => { sessionStorage.removeItem("library-token"); window.location.href = "/login"; }} className="text-sm text-slate-500">Sign out</button></div>
    <p className="text-xs font-bold uppercase tracking-[.18em] text-moss">Member portal</p><h1 className="mt-2 text-4xl font-semibold">{data ? `Hello, ${data.member.full_name.split(" ")[0]}.` : "Your reading shelf."}</h1><p className="mt-2 text-slate-500">Your borrowing activity and library account at a glance.</p><div className="mt-5"><Notice error={error}/></div>
    {data && <><div className="mt-7 grid gap-4 sm:grid-cols-3"><div className="rounded-2xl border border-line bg-white p-5"><p className="text-sm text-slate-500">Active checkouts</p><p className="mt-2 text-3xl font-semibold">{data.issues.filter((issue) => issue.status === "active").length}</p></div><div className="rounded-2xl border border-line bg-white p-5"><p className="text-sm text-slate-500">Outstanding fines</p><p className="mt-2 text-3xl font-semibold">{Number(data.outstanding_fines).toFixed(2)}</p></div><div className="rounded-2xl border border-line bg-white p-5"><p className="text-sm text-slate-500">Member email</p><p className="mt-2 truncate font-semibold">{data.member.email}</p></div></div>
      <section className="mt-6 overflow-hidden rounded-2xl border border-line bg-white"><div className="border-b border-line p-5"><h2 className="font-semibold">Borrowing history</h2><p className="mt-1 text-xs text-slate-500">Ask a librarian if you need help renewing an item.</p></div>{data.issues.length ? <div className="overflow-x-auto"><table><thead><tr><th>Book</th><th>Author</th><th>Checked out</th><th>Due date</th><th>Status</th></tr></thead><tbody>{data.issues.map((issue) => <tr key={issue.id}><td className="font-semibold text-ink">{issue.book}</td><td>{issue.author}</td><td>{new Date(issue.issue_date).toLocaleDateString()}</td><td>{new Date(issue.due_date).toLocaleDateString()}</td><td className="capitalize">{issue.status}</td></tr>)}</tbody></table></div> : <p className="p-8 text-sm text-slate-500">You do not have any borrowing activity yet.</p>}</section></>}
  </div></main>;
}
