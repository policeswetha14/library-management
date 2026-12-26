"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { api } from "@/services/api";
import { Book, Page } from "@/types";
import { Notice, PageTitle } from "@/components/Notice";

const blank = { isbn: "", title: "", author: "", publisher: "", category: "", publication_year: "", total_copies: "1", available_copies: "", shelf_location: "" };

export default function BooksPage() {
  const [books, setBooks] = useState<Book[]>([]);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async (q = "") => {
    try { setBooks((await api<Page<Book>>(`/books?limit=100&q=${encodeURIComponent(q)}`)).items); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load books"); }
  }, []);
  useEffect(() => { void load(""); }, [load]);

  function edit(book: Book) {
    setEditing(book.id);
    setForm({ isbn: book.isbn || "", title: book.title, author: book.author, publisher: book.publisher || "", category: book.category || "", publication_year: book.publication_year?.toString() || "", total_copies: String(book.total_copies), available_copies: String(book.available_copies), shelf_location: book.shelf_location || "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setSuccess("");
    const body = { ...form, isbn: form.isbn || null, publisher: form.publisher || null, category: form.category || null, publication_year: form.publication_year ? Number(form.publication_year) : null, total_copies: Number(form.total_copies), available_copies: form.available_copies === "" && !editing ? Number(form.total_copies) : Number(form.available_copies), shelf_location: form.shelf_location || null };
    try {
      await api(`/books${editing ? `/${editing}` : ""}`, { method: editing ? "PUT" : "POST", body: JSON.stringify(body) });
      setSuccess(editing ? "Book details updated." : "Book added to the collection."); setEditing(null); setForm(blank); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save book"); }
    finally { setBusy(false); }
  }
  async function remove(book: Book) {
    if (!window.confirm(`Delete "${book.title}"? Books with circulation history cannot be deleted.`)) return;
    try { await api(`/books/${book.id}`, { method: "DELETE" }); setSuccess("Book removed."); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not delete book"); }
  }
  const set = (key: keyof typeof blank, value: string) => setForm((old) => ({ ...old, [key]: value }));

  return <>
    <PageTitle title="Books" description="Manage the collection and keep shelf availability accurate."/>
    <Notice error={error} success={success}/>
    <form onSubmit={submit} className="mb-6 rounded-2xl border border-line bg-white p-5 shadow-card">
      <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">{editing ? "Update book" : "Add a book"}</h2>{editing && <button type="button" onClick={() => { setEditing(null); setForm(blank); }} className="text-sm text-moss">Cancel edit</button>}</div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label>Title<input required value={form.title} onChange={(e) => set("title", e.target.value)}/></label>
        <label>Author<input required value={form.author} onChange={(e) => set("author", e.target.value)}/></label>
        <label>ISBN<input value={form.isbn} onChange={(e) => set("isbn", e.target.value)}/></label>
        <label>Category<input value={form.category} onChange={(e) => set("category", e.target.value)}/></label>
        <label>Publisher<input value={form.publisher} onChange={(e) => set("publisher", e.target.value)}/></label>
        <label>Publication year<input type="number" min="0" max="2100" value={form.publication_year} onChange={(e) => set("publication_year", e.target.value)}/></label>
        <label>Total copies<input required type="number" min="0" value={form.total_copies} onChange={(e) => set("total_copies", e.target.value)}/></label>
        <label>Available copies<input type="number" min="0" value={form.available_copies} placeholder={editing ? "" : "Defaults to total"} onChange={(e) => set("available_copies", e.target.value)}/></label>
        <label>Shelf location<input value={form.shelf_location} onChange={(e) => set("shelf_location", e.target.value)}/></label>
      </div>
      <button disabled={busy} className="mt-4 rounded-lg bg-moss px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Saving…" : editing ? "Save changes" : "Add book"}</button>
    </form>
    <div className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4"><div><h2 className="font-semibold">Collection</h2><p className="mt-1 text-xs text-slate-500">{books.length} book records</p></div><input aria-label="Search books" className="max-w-xs" placeholder="Search title, author or ISBN…" value={query} onChange={(e) => { setQuery(e.target.value); void load(e.target.value); }}/></div>
      {books.length ? <div className="overflow-x-auto"><table><thead><tr><th>Title / Author</th><th>ISBN</th><th>Category</th><th>Availability</th><th>Actions</th></tr></thead><tbody>{books.map((book) => <tr key={book.id}><td><span className="font-semibold text-ink">{book.title}</span><span className="mt-1 block text-xs text-slate-500">{book.author}</span></td><td>{book.isbn || "—"}</td><td>{book.category || "—"}</td><td><span className={book.available_copies ? "text-moss" : "text-rose-600"}>{book.available_copies} / {book.total_copies} available</span></td><td><div className="flex gap-3"><button onClick={() => edit(book)} className="text-xs font-semibold text-moss">Edit</button><button onClick={() => void remove(book)} className="text-xs font-semibold text-rose-600">Delete</button></div></td></tr>)}</tbody></table></div> : <p className="p-8 text-sm text-slate-500">No books found. Add your first title above.</p>}
    </div>
  </>;
}
