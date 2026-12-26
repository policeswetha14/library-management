"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { api } from "@/services/api";
import { Book, Issue, Member, Page } from "@/types";
import { Notice, PageTitle } from "@/components/Notice";

export default function CirculationPage() {
  const [books, setBooks] = useState<Book[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const [bookData, memberData, issueData] = await Promise.all([
        api<Page<Book>>("/books?limit=100"),
        api<Page<Member>>("/members?limit=100"),
        api<Page<Issue>>("/issues?limit=100&status=active"),
      ]);
      setBooks(bookData.items); setMembers(memberData.items); setIssues(issueData.items); setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load circulation data"); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  async function issue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setSuccess("");
    const data = new FormData(event.currentTarget);
    try {
      const created = await api<Issue>("/issues", { method: "POST", body: JSON.stringify({ book_id: data.get("book_id"), member_id: data.get("member_id") }) });
      setSuccess(`Book issued. Due ${new Date(created.due_date).toLocaleDateString()}.`); event.currentTarget.reset(); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not issue book"); }
    finally { setBusy(false); }
  }
  async function returnCopy(issueId: string) {
    setError(""); setSuccess("");
    try { await api(`/issues/${issueId}/return`, { method: "POST" }); setSuccess("Book returned. Any overdue fine is now recorded."); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not return book"); }
  }
  const bookById = new Map(books.map((book) => [book.id, book]));
  const memberById = new Map(members.map((member) => [member.id, member]));
  return <>
    <PageTitle title="Circulation desk" description="Issue available copies and process returns with inventory updated atomically."/>
    <Notice error={error} success={success}/>
    <form onSubmit={issue} className="mb-6 rounded-2xl border border-line bg-white p-5 shadow-card"><h2 className="mb-4 font-semibold">Issue a book</h2><div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"><label>Available book<select name="book_id" required defaultValue=""><option value="" disabled>Select a title</option>{books.filter((book) => book.available_copies > 0).map((book) => <option key={book.id} value={book.id}>{book.title} — {book.available_copies} available</option>)}</select></label><label>Active member<select name="member_id" required defaultValue=""><option value="" disabled>Select a member</option>{members.filter((member) => member.is_active).map((member) => <option key={member.id} value={member.id}>{member.full_name} ({member.email})</option>)}</select></label><button disabled={busy || !books.some((book) => book.available_copies > 0) || !members.some((member) => member.is_active)} className="rounded-lg bg-moss px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Issuing…" : "Issue book"}</button></div><p className="mt-3 text-xs text-slate-500">Loan period and borrowing limit are calculated by the backend policy.</p></form>
    <div className="overflow-hidden rounded-2xl border border-line bg-white"><div className="border-b border-line p-4"><h2 className="font-semibold">Currently on loan</h2><p className="mt-1 text-xs text-slate-500">{issues.length} active issue records</p></div>
      {issues.length ? <div className="overflow-x-auto"><table><thead><tr><th>Book</th><th>Member</th><th>Issued</th><th>Due</th><th>Action</th></tr></thead><tbody>{issues.map((item) => <tr key={item.id}><td className="font-semibold text-ink">{bookById.get(item.book_id)?.title || item.book_id}</td><td>{memberById.get(item.member_id)?.full_name || item.member_id}</td><td>{new Date(item.issue_date).toLocaleDateString()}</td><td className={new Date(item.due_date) < new Date() ? "font-semibold text-rose-600" : ""}>{new Date(item.due_date).toLocaleDateString()}</td><td><button onClick={() => void returnCopy(item.id)} className="rounded-md border border-moss/20 px-3 py-1.5 text-xs font-semibold text-moss hover:bg-[#eff5ed]">Return</button></td></tr>)}</tbody></table></div> : <p className="p-8 text-sm text-slate-500">No books are currently on loan.</p>}</div>
  </>;
}
