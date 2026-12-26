"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/services/api";
import { Book, Issue, Member, Page } from "@/types";
import { Notice, PageTitle } from "@/components/Notice";

export default function HistoryPage() {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const [issuePage, bookPage, memberPage] = await Promise.all([
        api<Page<Issue>>("/issues?limit=100"),
        api<Page<Book>>("/books?limit=100"),
        api<Page<Member>>("/members?limit=100"),
      ]);
      setIssues(issuePage.items); setBooks(bookPage.items); setMembers(memberPage.items);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load transaction history"); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const bookMap = new Map(books.map((book) => [book.id, book.title]));
  const memberMap = new Map(members.map((member) => [member.id, member.full_name]));
  return <>
    <PageTitle title="Transaction history" description="A durable record of every checkout and return."/>
    <Notice error={error}/>
    <div className="overflow-hidden rounded-2xl border border-line bg-white"><div className="border-b border-line p-4"><h2 className="font-semibold">All circulation</h2><p className="mt-1 text-xs text-slate-500">{issues.length} issue records</p></div>
      {issues.length ? <div className="overflow-x-auto"><table><thead><tr><th>Transaction</th><th>Book</th><th>Member</th><th>Issued</th><th>Due / returned</th><th>Status</th></tr></thead><tbody>{issues.map((item) => <tr key={item.id}><td className="font-mono text-xs">{item.id.slice(0, 8)}</td><td className="font-medium text-ink">{bookMap.get(item.book_id) || "Book record"}</td><td>{memberMap.get(item.member_id) || "Member record"}</td><td>{new Date(item.issue_date).toLocaleDateString()}</td><td>{new Date(item.returned_at || item.due_date).toLocaleDateString()}</td><td><span className={item.status === "active" ? "rounded-full bg-[#f7f0df] px-2.5 py-1 text-xs text-[#927332]" : "rounded-full bg-[#e8f1e8] px-2.5 py-1 text-xs text-moss"}>{item.status}</span></td></tr>)}</tbody></table></div> : <p className="p-8 text-sm text-slate-500">No transaction history yet.</p>}</div>
  </>;
}
