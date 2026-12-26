import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-cream">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
        <Link href="/" className="flex items-center gap-3 font-semibold"><span className="grid h-10 w-10 place-items-center rounded-xl bg-moss text-lg text-white">L</span>Leaf &amp; Lore</Link>
        <div className="flex items-center gap-5"><Link href="/member" className="hidden text-sm text-slate-600 sm:block">Member portal</Link><Link href="/login" className="rounded-lg bg-ink px-4 py-2.5 text-sm font-medium text-white hover:bg-moss">Staff login</Link></div>
      </nav>
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 pb-20 pt-16 md:grid-cols-[1.05fr_.95fr] md:pb-28 md:pt-24">
        <div>
          <p className="mb-5 text-xs font-bold uppercase tracking-[.2em] text-moss">A calmer way to run your library</p>
          <h1 className="max-w-2xl text-5xl font-semibold leading-[1.08] tracking-tight text-ink md:text-7xl">Make room for <span className="font-serif italic text-moss">better stories.</span></h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-slate-600">Keep your collection, members and circulation in one thoughtful workspace. Clear inventory, dependable records, less time at the desk.</p>
          <div className="mt-8 flex flex-wrap gap-3"><Link href="/login" className="rounded-lg bg-moss px-5 py-3 text-sm font-semibold text-white hover:bg-[#194b3b]">Open library desk →</Link><Link href="/register" className="rounded-lg border border-line bg-white px-5 py-3 text-sm font-semibold text-ink hover:border-moss">Create member account</Link></div>
          <div className="mt-12 flex gap-8 border-t border-line pt-6 text-sm text-slate-500"><span><strong className="block text-xl text-ink">Clear</strong>inventory records</span><span><strong className="block text-xl text-ink">Secure</strong>role-based access</span><span><strong className="block text-xl text-ink">Simple</strong>circulation</span></div>
        </div>
        <div className="relative mx-auto w-full max-w-lg">
          <div className="absolute -left-7 top-8 h-32 w-32 rounded-full bg-[#e6d9bb] blur-2xl" />
          <div className="relative rounded-[2rem] border border-white bg-[#e8ede4] p-5 shadow-card md:p-8">
            <div className="text-sm font-semibold">One connected library workspace</div>
            <div className="mt-7 rounded-2xl bg-white p-5">
              <div className="flex items-start justify-between"><div><p className="text-xs text-slate-500">Collection care</p><p className="mt-1 text-2xl font-semibold">Made for everyday library work</p></div><span className="text-2xl text-moss">↗</span></div>
              <p className="mt-4 text-sm leading-6 text-slate-500">Keep inventory, reader accounts and lending history together, with the authoritative records in your database.</p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#315f4c] p-5 text-white"><span className="text-xs text-white/65">On the shelves</span><p className="mt-3 text-3xl font-semibold">Books</p><p className="mt-1 text-xs text-white/65">Ready for their next reader</p></div>
              <div className="rounded-2xl bg-[#f7f2e8] p-5"><span className="text-xs text-slate-500">Checked out</span><p className="mt-3 text-3xl font-semibold text-ink">Stories</p><p className="mt-1 text-xs text-slate-500">Out making memories</p></div>
            </div>
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white p-4"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f5e9d8] text-xl">✦</span><div><p className="text-sm font-semibold">A little more time for readers</p><p className="mt-1 text-xs text-slate-500">Designed for the everyday library.</p></div></div>
          </div>
        </div>
      </section>
      <footer className="border-t border-line py-6 text-center text-xs text-slate-500">Thoughtful tools for curious minds.</footer>
    </main>
  );
}
