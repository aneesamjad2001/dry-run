"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Host a Match Night, or join one with the code on the host's screen.
export function NightStart() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function host() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/nights", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      router.push(`/night/${data.code}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-6">
      <h2 className="font-serif text-3xl">Match Night</h2>
      <p className="mt-1 text-muted">In a room together? Everyone joins with a code, the room is paired up, and each pair&apos;s clones go on a first date.</p>
      <form
        className="mt-5 flex flex-col gap-3 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim().length === 5) router.push(`/night/${code.trim().toUpperCase()}`);
          else setError("The code is five letters and numbers.");
        }}
      >
        <label className="sr-only" htmlFor="night-code">
          Match Night code
        </label>
        <input
          id="night-code"
          className="field min-w-0 tracking-widest uppercase sm:w-48"
          placeholder="CODE"
          maxLength={5}
          autoCapitalize="characters"
          autoComplete="off"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <button className="btn btn-primary shrink-0" disabled={busy}>
          Join
        </button>
        {/* The code box takes the spare width; without these the label wrapped onto two lines. */}
        <button type="button" className="btn btn-ghost shrink-0 whitespace-nowrap sm:ml-auto" disabled={busy} onClick={host}>
          {busy ? "Opening…" : "Host one"}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
