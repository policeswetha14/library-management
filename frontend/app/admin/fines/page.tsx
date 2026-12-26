"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/services/api";
import { Fine, Issue, Member, Page } from "@/types";
import { Notice, PageTitle } from "@/components/Notice";

export default function FinesPage() {
  const [fines, setFines] = useState<Fine[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const refresh = useCallback(async () => {
    try {
      const [finePage, issuePage, memberPage] = await Promise.all([
        api<Page<Fine>>("/fines?limit=100&unpaid=true"),
        api<Page<Issue>>("/issues?limit=100"),
        api<Page<Member>>("/members?limit=100"),
      ]);
      setFines(finePage.items); setIssues(issuePage.items); setMembers(memberPage.items); setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load fines"); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  async function recordPayment(fine: Fine) {
    const remaining = Math.max(0, fine.amount - fine.paid_amount);
    const answer = window.prompt(`Outstanding balance: ${remaining.toFixed(2)}. Payment amount:`, remaining.toFixed(2));
    if (answer === null) return;
    const amount = Number(answer);
    if (!Number.isFinite(amount) || amount <= 0) { setError("Enter a positive payment amount."); return; }
    try { await api(`/fines/${fine.id}/payments`, { method: "POST", body: JSON.stringify({ amount }) }); setSuccess("Payment recorded."); setError(""); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not record payment"); }
  }
  const issueById = new Map(issues.map((item) => [item.id, item]));
  const memberById = new Map(members.map((item) => [item.id, item]));
  return <>
    <PageTitle title="Fine management" description="Review overdue balances and record full or partial payments."/>
    <Notice error={error} success={success}/>
    <div className="mb-5 grid gap-4 sm:grid-cols-2"><div className="rounded-2xl border border-line bg-white p-5"><p className="text-sm text-slate-500">Unpaid fines</p><p className="mt-2 text-3xl font-semibold">{fines.length}</p></div><div className="rounded-2xl border border-line bg-white p-5"><p className="text-sm text-slate-500">Outstanding balance shown</p><p className="mt-2 text-3xl font-semibold">{fines.reduce((sum, fine) => sum + fine.amount - fine.paid_amount, 0).toFixed(2)}</p></div></div>
    <div className="overflow-hidden rounded-2xl border border-line bg-white"><div className="border-b border-line p-4"><h2 className="font-semibold">Outstanding fine records</h2><p className="mt-1 text-xs text-slate-500">Fine rates are set by the backend configuration.</p></div>
      {fines.length ? <div className="overflow-x-auto"><table><thead><tr><th>Member</th><th>Issue</th><th>Overdue</th><th>Total</th><th>Paid</th><th>Balance</th><th>Action</th></tr></thead><tbody>{fines.map((fine) => { const issue = issueById.get(fine.issue_id); const member = issue ? memberById.get(issue.member_id) : null; return <tr key={fine.id}><td className="font-medium text-ink">{member?.full_name || "Member"}</td><td className="font-mono text-xs">{fine.issue_id.slice(0, 8)}</td><td>{fine.overdue_days} days</td><td>{fine.amount.toFixed(2)}</td><td>{fine.paid_amount.toFixed(2)}</td><td className="font-semibold">{(fine.amount - fine.paid_amount).toFixed(2)}</td><td><button onClick={() => void recordPayment(fine)} className="rounded-md bg-moss px-3 py-1.5 text-xs font-semibold text-white">Record payment</button></td></tr>; })}</tbody></table></div> : <p className="p-8 text-sm text-slate-500">No outstanding fines. All clear.</p>}</div>
  </>;
}
