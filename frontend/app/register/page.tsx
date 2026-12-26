"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { api, saveToken } from "@/services/api";
import { Notice } from "@/components/Notice";

interface RegistrationResponse { access_token: string }

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    const data = new FormData(event.currentTarget);
    try {
      const result = await api<RegistrationResponse>("/auth/register", { method: "POST", body: JSON.stringify({ full_name: data.get("full_name"), email: data.get("email"), password: data.get("password") }) });
      saveToken(result.access_token); router.push("/member");
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to register"); }
    finally { setBusy(false); }
  }
  return <main className="flex min-h-screen items-center justify-center bg-cream p-5"><form onSubmit={submit} className="w-full max-w-lg rounded-2xl border border-line bg-white p-8 shadow-card"><Link href="/" className="text-sm text-moss">← Leaf &amp; Lore</Link><h1 className="mt-7 text-3xl font-semibold">Join the library</h1><p className="mb-6 mt-2 text-sm text-slate-500">Create a member account to follow your borrowing history.</p><Notice error={error}/><div className="space-y-4"><label>Full name<input name="full_name" required maxLength={200}/></label><label>Email address<input name="email" type="email" required autoComplete="email"/></label><label>Password<input name="password" type="password" minLength={8} required autoComplete="new-password"/><span className="text-xs font-normal text-slate-500">Use at least 8 characters.</span></label></div><button disabled={busy} className="mt-6 w-full rounded-lg bg-moss py-3 font-semibold text-white disabled:opacity-60">{busy ? "Creating account…" : "Create account"}</button><p className="mt-5 text-center text-sm text-slate-500">Already registered? <Link href="/login" className="font-semibold text-moss">Sign in</Link></p></form></main>;
}
