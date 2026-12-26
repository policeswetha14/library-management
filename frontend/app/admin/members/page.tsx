"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { api } from "@/services/api";
import { Member, Page } from "@/types";
import { Notice, PageTitle } from "@/components/Notice";

export default function MembersPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Member | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async (q = "") => {
    try { setMembers((await api<Page<Member>>(`/members?limit=100&q=${encodeURIComponent(q)}`)).items); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load members"); }
  }, []);
  useEffect(() => { void load(""); }, [load]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setSuccess("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const body = { full_name: data.get("full_name"), email: data.get("email"), phone: data.get("phone") || null, address: data.get("address") || null, membership_type: data.get("membership_type") || "standard", is_active: editing?.is_active ?? true };
    try { await api(`/members${editing ? `/${editing.id}` : ""}`, { method: editing ? "PUT" : "POST", body: JSON.stringify(body) }); form.reset(); setSuccess(editing ? "Member profile updated." : "Member registered."); setEditing(null); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not register member"); }
    finally { setBusy(false); }
  }
  async function toggle(member: Member) {
    if (member.is_active && !window.confirm(`Deactivate ${member.full_name}'s membership?`)) return;
    try {
      await api(`/members/${member.id}`, { method: "PUT", body: JSON.stringify({ ...member, is_active: !member.is_active }) });
      setSuccess(`${member.full_name} is now ${member.is_active ? "inactive" : "active"}.`); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update member"); }
  }
  return <>
    <PageTitle title="Members" description="Register readers and keep membership profiles current."/>
    <Notice error={error} success={success}/>
    <form key={editing?.id || "new"} onSubmit={submit} className="mb-6 rounded-2xl border border-line bg-white p-5 shadow-card"><div className="mb-4 flex justify-between"><h2 className="font-semibold">{editing ? "Update member profile" : "Register a member"}</h2>{editing && <button type="button" onClick={() => setEditing(null)} className="text-sm text-moss">Cancel edit</button>}</div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><label>Full name<input name="full_name" required maxLength={200} defaultValue={editing?.full_name || ""}/></label><label>Email<input name="email" type="email" required defaultValue={editing?.email || ""}/></label><label>Phone<input name="phone" defaultValue={editing?.phone || ""}/></label><label>Membership type<select name="membership_type" defaultValue={editing?.membership_type || "standard"}><option value="standard">Standard</option><option value="student">Student</option><option value="faculty">Faculty</option></select></label><label className="sm:col-span-2">Address<input name="address" defaultValue={editing?.address || ""}/></label></div><button disabled={busy} className="mt-4 rounded-lg bg-moss px-4 py-2.5 text-sm font-semibold text-white">{busy ? "Saving…" : editing ? "Save profile" : "Register member"}</button></form>
    <div className="overflow-hidden rounded-2xl border border-line bg-white"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4"><div><h2 className="font-semibold">Member directory</h2><p className="mt-1 text-xs text-slate-500">{members.length} records</p></div><input aria-label="Search members" className="max-w-xs" placeholder="Search name or email…" value={query} onChange={(e) => { setQuery(e.target.value); void load(e.target.value); }}/></div>
      {members.length ? <div className="overflow-x-auto"><table><thead><tr><th>Name</th><th>Contact</th><th>Membership</th><th>Status</th><th>Action</th></tr></thead><tbody>{members.map((member) => <tr key={member.id}><td className="font-semibold text-ink">{member.full_name}</td><td>{member.email}<span className="mt-1 block text-xs text-slate-500">{member.phone || "No phone"}</span></td><td className="capitalize">{member.membership_type}</td><td><span className={member.is_active ? "text-moss" : "text-rose-600"}>{member.is_active ? "Active" : "Inactive"}</span></td><td><div className="flex gap-3"><button onClick={() => { setEditing(member); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="text-xs font-semibold text-moss">Edit</button><button onClick={() => void toggle(member)} className="text-xs font-semibold text-moss">{member.is_active ? "Deactivate" : "Reactivate"}</button></div></td></tr>)}</tbody></table></div> : <p className="p-8 text-sm text-slate-500">No members found.</p>}</div>
  </>;
}
