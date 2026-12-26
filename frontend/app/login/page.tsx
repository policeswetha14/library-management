"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { api, saveToken } from "@/services/api";
import { Notice } from "@/components/Notice";

interface LoginResponse { access_token: string; user: { role: string } }

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    const data = new FormData(event.currentTarget);
    try {
      const result = await api<LoginResponse>("/auth/login", { method: "POST", body: JSON.stringify({ email: data.get("email"), password: data.get("password") }) });
      saveToken(result.access_token);
      router.push(result.user.role === "admin" ? "/admin" : "/member");
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to sign in"); }
    finally { setBusy(false); }
  }
  return <main className="grid min-h-screen bg-cream md:grid-cols-2">
    <div className="hidden items-center justify-center bg-[#e5ebe2] p-12 md:flex"><div className="max-w-md"><Link href="/" className="font-semibold">← Leaf &amp; Lore</Link><h1 className="mt-16 text-5xl font-semibold leading-tight">Your library, <span className="font-serif italic text-moss">in good order.</span></h1><p className="mt-5 leading-7 text-slate-600">A helpful place to keep the books moving and the readers connected.</p></div></div>
    <div className="flex items-center justify-center p-6"><form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-line bg-white p-8 shadow-card"><Link href="/" className="text-sm text-moss">← Back to home</Link><p className="mt-8 text-xs font-bold uppercase tracking-[.18em] text-moss">Welcome back</p><h2 className="mt-2 text-3xl font-semibold">Sign in to your desk</h2><p className="mb-7 mt-2 text-sm text-slate-500">Use your library account credentials.</p><Notice error={error}/><div className="space-y-4"><label>Email address<input name="email" type="email" autoComplete="email" required /></label><label>Password<input name="password" type="password" autoComplete="current-password" required /></label></div><button disabled={busy} className="mt-6 w-full rounded-lg bg-moss py-3 font-semibold text-white disabled:opacity-60">{busy ? "Signing in…" : "Sign in"}</button><p className="mt-5 text-center text-sm text-slate-500">New here? <Link href="/register" className="font-semibold text-moss">Create a member account</Link></p></form></div>
  </main>;
}
