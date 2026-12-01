"use client";

import { useState } from "react";
import { contactLine, contactWorks, parseContact, type Contact } from "@/lib/questions";
import { ContactInput } from "./ContactInput";

/**
 * On the home page: how a match reaches you, and a way to change it without redoing the
 * interview. People who built a clone when this was a free-text box may have left just
 * "instagram"; they are told, and the box is already open.
 */
export function ContactEditor({ line }: { line: string }) {
  const [current, setCurrent] = useState(line);
  const works = contactWorks(current);
  const [editing, setEditing] = useState(!works);
  const [draft, setDraft] = useState<Contact>(parseContact(line));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reach: draft }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "That didn't save.");
      setCurrent(data.contact);
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't save.");
    }
    setBusy(false);
  }

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="min-w-[11rem] flex-1">
          <span className="block font-medium">How a match reaches you</span>
          <span className="block text-[15px] [overflow-wrap:anywhere]">{current}</span>
          <span className="block text-sm text-muted">Only shown when you both say you want to meet.</span>
        </p>
        <button className="btn btn-ghost" onClick={() => setEditing(true)}>
          Change it
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!works && (
        <p role="alert" className="rounded-xl bg-warn-soft px-4 py-3 text-warn">
          A match couldn&apos;t reach you yet. You wrote &ldquo;{current || "nothing"}&rdquo;, which doesn&apos;t say who you are there. Add your handle, number or
          email.
        </p>
      )}
      <ContactInput value={draft} onChange={setDraft} />
      {error && (
        <p role="alert" className="text-sm text-warn">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-primary" disabled={busy || !("line" in contactLine(draft))} onClick={save}>
          {busy ? "Saving…" : "Save"}
        </button>
        {works && (
          <button
            className="btn btn-ghost"
            disabled={busy}
            onClick={() => {
              setDraft(parseContact(current));
              setEditing(false);
            }}
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
