"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Avatar } from "./Avatar";
import { JoinQr } from "./JoinQr";
import type { NightView } from "@/lib/data";

// One Match Night room. Everyone in it sees who else is here; the host closes the room,
// and then each person sees only their own pair. A room is paired in rounds: whoever a
// round leaves without a pair stays in it, new people join with the same code, and the
// host opens the next round. One room, and one QR code, lasts a whole event.

const I_AM = [
  { value: "woman", label: "A woman" },
  { value: "man", label: "A man" },
  { value: "nonbinary", label: "Nonbinary" },
  { value: "", label: "Rather not say" },
];
const OPEN_TO = [
  { value: "everyone", label: "Everyone" },
  { value: "women", label: "Women" },
  { value: "men", label: "Men" },
];

// This site's address, known only in the browser (empty while the server renders).
const noSubscribe = () => () => {};
const useOrigin = () =>
  useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => "",
  );

export function NightRoom({ initial }: { initial: NightView }) {
  const [night, setNight] = useState(initial);
  const [offline, setOffline] = useState(false); // the room stopped answering: what's on screen may be old
  const origin = useOrigin();
  const [iAm, setIAm] = useState("");
  const [openTo, setOpenTo] = useState("everyone");
  // Whose card is open in the list of people. Real people's ids never reach the browser,
  // so a person is told apart by their place in the list, their name and their photo
  // (two people called Alex with no photo are still two people).
  const [shown, setShown] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pause, setPause] = useState<string | null>(null);
  const [runId, setRunId] = useState(0); // bump to retry the matching after an error
  const url = `/api/nights/${night.code}`;

  const act = useCallback(
    async (body: object): Promise<{ ok: boolean; status: number; data: NightView & { error?: string; retryAfter?: number } }> => {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({ error: "Lost connection." }));
      return { ok: res.ok, status: res.status, data };
    },
    [url],
  );

  async function press(body: object) {
    setBusy(true);
    setError(null);
    try {
      const r = await act(body);
      if (r.ok) setNight(r.data);
      else setError(r.data.error ?? "Something went wrong.");
    } catch {
      setError("Lost connection. Check your internet and try again.");
    }
    setBusy(false);
  }

  // The host's tab does the matching, one small request at a time.
  const driving = night.isHost && night.status === "matching";
  useEffect(() => {
    if (!driving) return;
    let cancelled = false;
    (async () => {
      while (!cancelled) {
        let r;
        try {
          r = await act({ action: "next" });
        } catch {
          if (!cancelled) setError("Lost connection. Check your internet and try again.");
          return;
        }
        if (cancelled) return;
        if (r.status === 429 && r.data.retryAfter) {
          // The free models are busy. Wait and carry on; this isn't an error. A few random
          // extra seconds, so everything that is waiting doesn't retry at the same moment.
          setPause(r.data.error ?? null);
          await new Promise((done) => setTimeout(done, (r.data.retryAfter! + Math.random() * 8) * 1000));
          setPause(null);
          continue;
        }
        if (!r.ok) {
          setError(r.data.error ?? "Something went wrong.");
          return;
        }
        setNight(r.data);
        if (r.data.status !== "matching") return;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [driving, act, runId]);

  // Everyone else just watches the room. That includes someone a round left without a
  // pair: their page has to notice when the next round opens.
  const waitingForNextRound = night.status === "matched" && night.joined && !night.pair && !night.isHost;
  const watching = night.status === "open" || (night.status === "matching" && !night.isHost) || waitingForNextRound;
  useEffect(() => {
    if (!watching) return;
    let misses = 0;
    const t = setInterval(async () => {
      const res = await fetch(url).catch(() => null);
      if (res?.ok) {
        misses = 0;
        setOffline(false);
        setNight(await res.json());
      } else if (++misses >= 3) {
        setOffline(true); // about ten seconds without an answer: say so instead of looking frozen
      }
    }, 3000);
    return () => clearInterval(t);
  }, [watching, url]);

  const count = night.people.length;
  const keyOf = (p: { name: string; photo: string | null }, i: number) => `${i}|${p.name}|${p.photo ?? ""}`;
  const card = night.people.find((p, i) => keyOf(p, i) === shown) ?? null;
  const title = night.name || `${night.hostName}'s Match Night`;

  return (
    <div className="mx-auto max-w-xl space-y-8 py-4">
      <header>
        <p className="text-sm font-medium tracking-wide text-muted uppercase">Match Night</p>
        <h1 className="mt-1 font-serif text-5xl leading-tight">{title}</h1>
      </header>

      {night.pair && (
        <section className="rounded-2xl border border-accent/40 bg-card p-8 text-center shadow-card">
          <p className="text-muted">Tonight, your clone is going on a first date with</p>
          <div className="mt-5 flex justify-center">
            <Avatar name={night.pair.name} photo={night.pair.photo} size={112} />
          </div>
          <p className="mt-4 font-serif text-5xl">{night.pair.name}</p>
          {night.pair.year && <p className="mt-2 text-muted">{night.pair.year}</p>}
          {night.pair.bio && <p className="mx-auto mt-3 max-w-sm rounded-2xl bg-soft px-4 py-3 text-[15px]">{night.pair.bio}</p>}
          <Link href={`/dates/${night.pair.dateId}`} className="btn btn-primary mt-7">
            Watch the date
          </Link>
          <p className="mt-4 text-sm text-muted">Then go and find {night.pair.name}. They&apos;re somewhere in this room.</p>
          {night.status !== "matched" && <p className="mt-3 text-sm text-muted">The room is open for another round. Your pair stays yours.</p>}
        </section>
      )}

      {night.status === "open" && (
        <section className="rounded-2xl border border-accent/40 bg-card p-6 text-center shadow-card">
          {/* Once you're in, your screen is what the next person scans. */}
          {(night.isHost || night.joined) && origin ? (
            <>
              <p className="text-sm text-muted">To join, point your phone&apos;s camera here</p>
              <div className="mt-3 flex justify-center">
                <JoinQr url={`${origin}/night/${night.code}`} />
              </div>
              <p className="mt-4 text-sm text-muted">
                or go to <span className="font-medium text-fg">{origin.replace(/^https?:\/\//, "")}</span> and type this code
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">To join, go to Dry Run and type this code</p>
          )}
          {/* The left padding balances the spacing after the last letter, so the code sits centred. */}
          <p className="mt-2 pl-[0.2em] font-serif text-5xl tracking-[0.2em] sm:text-6xl">{night.code}</p>
        </section>
      )}

      {night.status === "open" && !night.joined && (
        <section className="rounded-2xl border border-line bg-card p-6">
          <h2 className="font-serif text-3xl">Join the room</h2>
          <p className="mt-1 text-muted">
            When {night.isHost ? "you close" : `${night.hostName} closes`} the room, we pair up the people in it and each pair&apos;s clones go on a first date.
          </p>
          <fieldset className="mt-6">
            <legend className="font-medium">I am…</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {I_AM.map((o) => (
                <button key={o.value} type="button" aria-pressed={iAm === o.value} className={`chip ${iAm === o.value ? "chip-on" : ""}`} onClick={() => setIAm(o.value)}>
                  {o.label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="mt-5">
            <legend className="font-medium">Tonight I&apos;d like to meet…</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {OPEN_TO.map((o) => (
                <button key={o.value} type="button" aria-pressed={openTo === o.value} className={`chip ${openTo === o.value ? "chip-on" : ""}`} onClick={() => setOpenTo(o.value)}>
                  {o.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-sm text-muted">Here to find friends rather than a date? Choose Everyone.</p>
          </fieldset>
          <p className="mt-4 text-sm text-muted">
            These two answers are only used to pair you. Nobody in the room sees them, or your clone&apos;s private profile. People in the room do see
            your first name, your photo, where you are at UChicago and your one line.
          </p>
          <button className="btn btn-primary mt-6" disabled={busy} onClick={() => press({ action: "join", iAm, openTo })}>
            {busy ? "Joining…" : "I'm in"}
          </button>
        </section>
      )}

      {night.status === "open" && night.joined && !night.pair && (
        <p className="rounded-2xl bg-soft px-5 py-4">
          You&apos;re in. {night.isHost ? "Close the room when everyone has joined." : `Waiting for ${night.hostName} to close the room.`} If you
          leave this page, the room is on your home page under &ldquo;Your rooms&rdquo;.{" "}
          <button className="underline" disabled={busy} onClick={() => press({ action: "leave" })}>
            Leave
          </button>
        </p>
      )}

      {night.status === "matching" && (
        <section className="rounded-2xl border border-line bg-card p-6 text-center" aria-live="polite">
          <h2 className="font-serif text-3xl">Pairing the room…</h2>
          <p className="mt-2 text-muted">
            {night.ranked < count ? `Getting to know everyone: ${night.ranked} of ${count}` : "Making the pairs"}
          </p>
          <div className="mx-auto mt-4 h-2 max-w-xs overflow-hidden rounded-full bg-soft">
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${count ? Math.round((100 * night.ranked) / count) : 0}%` }} />
          </div>
          {pause && <p className="mt-4 text-sm text-muted">{pause}</p>}
          <p className="mt-4 text-sm text-muted">
            {night.isHost
              ? "Keep this page open until the pairs are made. If you leave, come back to this room to carry on."
              : `${night.hostName} is making the pairs. If this stops moving, ask them to open this room again.`}
          </p>
        </section>
      )}

      {night.status === "matched" && !night.pair && (
        <section className="rounded-2xl border border-line bg-card p-6">
          <h2 className="font-serif text-3xl">{night.joined ? "No pair for you this round" : "The pairs are made"}</h2>
          <p className="mt-2 text-muted">
            {night.joined
              ? `It happens when there's an odd number of people, or when nobody else waiting fits both ways: a pair needs two people who each said they'd like to meet the other. It says nothing about you. You're still in the room: ${
                  night.isHost ? "open the next round below when more people arrive" : `when ${night.hostName} opens the next round`
                }${night.isHost ? ", and you're in it with them." : ", you're in it with whoever joins. Keep this page open."} Meanwhile, try a dry run with a demo person.`
              : `${night.pairsMade ?? 0} ${night.pairsMade === 1 ? "pair is" : "pairs are"} watching their clones' first dates. ${
                  night.isHost ? "" : `To join, ask ${night.hostName} to open the next round.`
                }`}
          </p>
          <Link href="/home" className="btn btn-ghost mt-5">
            Back to my dry runs
          </Link>
        </section>
      )}

      {night.status === "matched" && night.isHost && (
        <section className="rounded-2xl border border-line bg-card p-6">
          <h2 className="font-serif text-3xl">
            {night.pairsMade ?? 0} {night.pairsMade === 1 ? "pair" : "pairs"} made so far
          </h2>
          <p className="mt-2 text-muted">
            More people arriving, or someone left without a pair? Open the next round. The same code keeps working, anyone who wasn&apos;t paired
            stays in line, and you pair again when you&apos;re ready.
          </p>
          {/* Two or more left over means none of them fit each other both ways: say why, or it looks broken. */}
          {night.people.length >= 2 && (
            <p className="mt-2 text-muted">
              {night.people.length} people are still waiting. A pair needs two people who each said they&apos;d like to meet the other, so a round can
              end with people left over. They&apos;re paired when someone who fits joins.
            </p>
          )}
          <button className="btn btn-primary mt-5" disabled={busy} onClick={() => press({ action: "again" })}>
            Open the next round
          </button>
        </section>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-red-900">
          <p>{error}</p>
          {driving && (
            <button
              className="btn btn-ghost mt-3"
              onClick={() => {
                setError(null);
                setRunId((n) => n + 1);
              }}
            >
              Try again
            </button>
          )}
        </div>
      )}

      {offline && watching && (
        <p role="status" className="rounded-2xl bg-soft px-5 py-4 text-sm text-muted">
          Having trouble checking for updates. We&apos;ll keep trying; check your connection if this stays.
        </p>
      )}

      {(night.status !== "matched" || count > 0) && (
        <section>
          <h2 className="font-semibold">
            {night.status === "matched" ? "Waiting for the next round" : night.alreadyPaired > 0 ? "Waiting to be paired" : "In the room"}{" "}
            <span className="font-normal text-muted">· {count}</span>
          </h2>
          {night.alreadyPaired > 0 && <p className="mt-1 text-sm text-muted">{night.alreadyPaired} people already paired tonight.</p>}
          {count === 0 ? (
            <p className="mt-2 text-muted">{night.alreadyPaired > 0 ? "Nobody waiting yet. Share the code." : "Nobody yet. Share the code."}</p>
          ) : (
            <>
              <ul className="mt-3 flex flex-wrap gap-3">
                {night.people.map((p, i) => {
                  const on = keyOf(p, i) === shown;
                  return (
                    <li key={i}>
                      <button
                        type="button"
                        aria-expanded={on}
                        onClick={() => setShown(on ? null : keyOf(p, i))}
                        className={`flex items-center gap-2 rounded-full border py-1 pr-4 pl-1 ${on ? "border-accent bg-accent-soft" : "border-line bg-card hover:bg-soft"}`}
                      >
                        <Avatar name={p.name} photo={p.photo} size={32} />
                        <span className="text-sm">{p.me ? `${p.name} (you)` : p.name}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-sm text-muted">Tap someone to see their photo and their one line.</p>
              {card && (
                <div className="mt-4 max-w-xs overflow-hidden rounded-3xl border border-line bg-card shadow-card">
                  {card.photo ? (
                    // A plain <img>: a small private image behind our own route, as in Avatar.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={card.photo} alt={`${card.name}'s photo`} width={320} height={320} className="aspect-square w-full bg-soft object-cover" />
                  ) : (
                    <div className="grid aspect-[4/3] place-items-center bg-soft">
                      <Avatar name={card.name} size={112} />
                    </div>
                  )}
                  <div className="p-5">
                    <p className="font-serif text-3xl leading-tight">{card.name}</p>
                    {card.year && <p className="mt-1 text-sm text-muted">{card.year}</p>}
                    {card.bio && <p className="mt-3 rounded-2xl rounded-tl-sm bg-soft px-4 py-3 text-[15px]">{card.bio}</p>}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {night.status === "open" && night.isHost && (
        <section className="border-t border-line pt-6">
          <button className="btn btn-primary" disabled={busy || count < 2} onClick={() => press({ action: "next" })}>
            Close the room and pair everyone
          </button>
          <p className="mt-2 text-sm text-muted">
            {count < 2
              ? night.alreadyPaired > 0
                ? "You need at least two people waiting to be paired."
                : "You need at least two people in the room."
              : "Joining pauses while the pairs are made. You can open another round afterwards for anyone who arrives later."}
          </p>
        </section>
      )}
    </div>
  );
}
