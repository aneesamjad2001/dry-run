"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { cleanFacts, cleanStanding, CONTACT_WAYS, contactLine, FACTS, LEVELS, MAX_ANSWER, MAX_FIELD, MIN_ANSWER, NO_CONTACT, QUESTIONS, standingLine, type Contact, type FactChoices, type Standing } from "@/lib/questions";
import type { CloneProfile, FollowUp } from "@/lib/engine";
import { ContactInput } from "./ContactInput";
import { Dictate } from "./Dictate";

// The steps, in order: about you, quick facts (taps), the questions in your own words,
// then up to three follow-ups written for this person once the questions are done.
const FACTS_STEP = 1;
const FIRST_Q = 2;

type Basics = { name: string; standing: Standing; bio: string; contact: Contact };
type Asked = FollowUp & { answer: string };
/** Everything a person has entered so far, and where they are in the interview. */
type Progress = { basics: Basics; answers: string[]; facts: FactChoices; followUps: Asked[] | null; step: number };

// ---------------------------------------------------------------------------
// Picking up where you left off
//
// Five minutes of typing shouldn't be lost to a reload, a crash or a stray swipe back. So
// what a person has entered is kept in their own browser as they go, and the interview
// reopens on the same question. It stays on their device (the server gets nothing until
// they build the clone), is named after their account so someone else signing in on the
// same laptop never sees it, is deleted once the clone is built, and is ignored after
// six hours.
const DRAFT_HOURS = 6;
const draftName = (key: string) => `dryrun:interview:${key}`;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

function loadDraft(key: string): Progress | null {
  try {
    const d = JSON.parse(window.localStorage.getItem(draftName(key)) ?? "null") as (Partial<Progress> & { at?: number }) | null;
    if (!d || typeof d.at !== "number" || Date.now() - d.at > DRAFT_HOURS * 3_600_000) {
      window.localStorage.removeItem(draftName(key));
      return null;
    }
    // It is only ever what this browser saved, but it is still read as carefully as a form.
    const b = (d.basics ?? {}) as Partial<Basics>;
    const answers = QUESTIONS.map((_, i) => text(Array.isArray(d.answers) ? d.answers[i] : "", MAX_ANSWER));
    const followUps = Array.isArray(d.followUps)
      ? d.followUps.slice(0, 3).map((f) => ({ q: text(f?.q, 240), hint: text(f?.hint, 200), answer: text(f?.answer, MAX_ANSWER) })).filter((f) => f.q)
      : null;
    const last = FIRST_Q + QUESTIONS.length + (followUps?.length ?? 0) - 1;
    const step = Number.isInteger(d.step) ? Math.min(Math.max(d.step as number, 0), last) : 0;
    return {
      basics: {
        name: text(b.name, 40),
        standing: cleanStanding(b.standing),
        bio: text(b.bio, 160),
        contact: CONTACT_WAYS.some((w) => w.id === b.contact?.way) ? { way: b.contact!.way, value: text(b.contact!.value, 100) } : NO_CONTACT,
      },
      answers,
      facts: cleanFacts(d.facts),
      followUps,
      step,
    };
  } catch {
    return null; // storage is off, or what was there isn't ours
  }
}

function saveDraft(key: string, p: Progress) {
  try {
    window.localStorage.setItem(draftName(key), JSON.stringify({ at: Date.now(), ...p }));
  } catch {
    // Private windows and full storage: the interview works the same, it just can't be resumed.
  }
}

function clearDraft(key: string) {
  try {
    window.localStorage.removeItem(draftName(key));
  } catch {
    // Nothing to clear.
  }
}

type Props = {
  initial: Basics & { answers: string[]; facts: FactChoices };
  next: string | null;
  isRedo: boolean;
  /** Names this person's saved draft in their browser: their own account id. */
  draftKey: string;
  /** For a guest (not a UChicago email): the invite they are answering, which is what lets them build a clone. */
  invite?: string | null;
  /** True for a guest, who is asked about studying in words that don't assume UChicago. */
  guest?: boolean;
};

const noSubscribe = () => () => {};

export function Interview(props: Props) {
  // False on the server and for the browser's first paint, so both draw the same thing.
  // Only then is the form drawn, with whatever this browser had saved.
  const inBrowser = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  if (!inBrowser) {
    return (
      <div className="mx-auto max-w-xl py-6" aria-busy="true">
        <div className="mb-8 h-1.5 rounded-full bg-soft" />
      </div>
    );
  }
  return <InterviewForm {...props} />;
}

function InterviewForm({ initial, next, isRedo, draftKey, invite = null, guest = false }: Props) {
  const router = useRouter();
  const fresh: Progress = {
    basics: { name: initial.name, standing: initial.standing, bio: initial.bio, contact: initial.contact },
    answers: initial.answers,
    facts: initial.facts,
    followUps: null,
    step: 0,
  };
  const [saved] = useState(() => loadDraft(draftKey)); // read once, when the form first appears
  const [resumed, setResumed] = useState(saved !== null);
  const [welcome, setWelcome] = useState(saved !== null); // the "welcome back" line, until they move on
  const [basics, setBasics] = useState<Basics>((saved ?? fresh).basics);
  const [answers, setAnswers] = useState<string[]>((saved ?? fresh).answers);
  const [facts, setFacts] = useState<FactChoices>((saved ?? fresh).facts);
  // null = not asked yet. Asked once the typed questions are done.
  const [followUps, setFollowUps] = useState<Asked[] | null>((saved ?? fresh).followUps);
  const [step, setStep] = useState((saved ?? fresh).step);
  const [phase, setPhase] = useState<"asking" | "thinking" | "building" | "review">("asking");
  const [clone, setClone] = useState<CloneProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const total = QUESTIONS.length;
  const qi = step - FIRST_Q; // index into QUESTIONS, when on a typed question
  const fi = step - FIRST_Q - total; // index into followUps, when on a follow-up
  const onQuestion = qi >= 0 && qi < total;
  const onFollowUp = fi >= 0 && !!followUps?.[fi];
  const current = onQuestion ? answers[qi] : onFollowUp ? followUps![fi].answer : "";
  const lastStep = FIRST_Q + total + (followUps?.length ?? 0) - 1;
  const canNext =
    step === 0
      ? basics.name.trim().length > 0 && "line" in contactLine(basics.contact)
      : onQuestion
        ? current.trim().length >= MIN_ANSWER
        : true; // quick facts and follow-ups can be skipped
  // The bar leaves room for follow-ups before we know how many there are.
  const progress = step / (FIRST_Q + total + (followUps?.length ?? 2));

  // Keep what they've entered, once they've entered something.
  const untouched = !resumed && JSON.stringify({ basics, answers, facts, followUps, step }) === JSON.stringify(fresh);
  useEffect(() => {
    if (phase === "asking" && !untouched) saveDraft(draftKey, { basics, answers, facts, followUps, step });
  }, [draftKey, phase, untouched, basics, answers, facts, followUps, step]);

  function startOver() {
    clearDraft(draftKey);
    setBasics(fresh.basics);
    setAnswers(fresh.answers);
    setFacts(fresh.facts);
    setFollowUps(null);
    setStep(0);
    setResumed(false);
    setWelcome(false);
    setError(null);
  }

  const line = standingLine(basics.standing);
  const level = LEVELS.find((l) => l.id === basics.standing.level);

  const payload = () => ({
    name: basics.name,
    standing: basics.standing,
    bio: basics.bio,
    reach: basics.contact,
    answers,
    facts,
    followUps: (followUps ?? []).map((f) => ({ question: f.q, answer: f.answer })),
    ...(invite ? { invite } : {}),
  });

  function setCurrent(text: string) {
    if (onQuestion) setAnswers(answers.map((a, i) => (i === qi ? text : a)));
    else if (onFollowUp) setFollowUps(followUps!.map((f, i) => (i === fi ? { ...f, answer: text } : f)));
  }

  async function build() {
    setPhase("building");
    setError(null);
    try {
      const res = await fetch("/api/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload()) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      setClone(data.clone);
      setPhase("review");
      clearDraft(draftKey); // it's saved for real now
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setPhase("asking");
    }
  }

  /** Ask for follow-ups. If that fails for any reason, carry on without them. */
  async function askFollowUps() {
    setPhase("thinking");
    setError(null);
    let asked: FollowUp[] = [];
    try {
      const res = await fetch("/api/profile/followups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload()) });
      const data = await res.json();
      if (res.ok && Array.isArray(data.questions)) asked = data.questions;
    } catch {
      // No follow-ups this time.
    }
    setFollowUps(asked.map((f) => ({ ...f, answer: "" })));
    if (asked.length) {
      setStep(FIRST_Q + total);
      setPhase("asking");
    } else {
      build();
    }
  }

  function goNext() {
    if (!canNext) return;
    setWelcome(false);
    if (step === FIRST_Q + total - 1 && followUps === null) askFollowUps();
    else if (step < lastStep) setStep(step + 1);
    else build();
  }

  if (phase === "thinking") {
    return (
      <div className="py-24 text-center" role="status">
        <p className="font-serif text-4xl">Reading what you wrote…</p>
        <p className="mt-3 text-muted">A couple of follow-up questions are on the way, so your clone doesn&apos;t have to guess.</p>
        <p className="typing mt-6 text-accent" aria-hidden>
          <span />
          <span />
          <span />
        </p>
      </div>
    );
  }

  if (phase === "building") {
    return (
      <div className="py-24 text-center" role="status">
        <p className="font-serif text-4xl">Getting to know you…</p>
        <p className="mt-3 text-muted">Your clone is reading your answers. About 20 seconds.</p>
        <p className="typing mt-6 text-accent" aria-hidden>
          <span />
          <span />
          <span />
        </p>
      </div>
    );
  }

  if (phase === "review" && clone) {
    return (
      <div className="py-6">
        <p className="text-sm font-medium uppercase tracking-wide text-muted">Your clone</p>
        <h1 className="mt-1 font-serif text-5xl leading-tight">Does this sound like you?</h1>
        <p className="mt-3 text-muted">Only your clone uses this. No other student ever sees it, including the people you go on dry runs with.</p>
        <div className="mt-6 space-y-5 rounded-2xl border border-line bg-card p-6 shadow-card">
          <p className="text-lg">{clone.summary}</p>
          <Row label="Looking for">{clone.looking_for}</Row>
          <Row label="Cares about">{clone.values.join(" · ")}</Row>
          <Row label="Won't budge on">
            <ul className="list-disc pl-5">
              {clone.dealbreakers.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </Row>
          <Row label="In a disagreement">{clone.conflict_style}</Row>
          {!!clone.facts?.length && (
            <Row label="Knows for sure">
              <ul className="list-disc pl-5">
                {clone.facts.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </Row>
          )}
          <Row label="Sounds like">
            <div className="flex flex-wrap gap-2">
              {clone.sample_lines.map((l) => (
                <span key={l} className="rounded-2xl rounded-br-sm bg-me-soft px-3 py-1.5 text-[15px]">
                  {l}
                </span>
              ))}
            </div>
          </Row>
        </div>
        <p className="mt-4 text-sm text-muted">
          Your clone works only from what&apos;s here. If your date asks about anything else, it&apos;s meant to say &ldquo;ask me in person&rdquo; rather than guess.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button className="btn btn-primary" onClick={() => router.push(next ?? "/home")}>
            That&apos;s me
          </button>
          <button
            className="btn btn-ghost"
            onClick={() => {
              setPhase("asking");
              setFollowUps(null); // changed answers get fresh follow-ups
              setStep(FACTS_STEP);
            }}
          >
            Change my answers
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl py-6">
      <div className="mb-8 h-1.5 overflow-hidden rounded-full bg-soft" role="progressbar" aria-label="Interview progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
        <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${progress * 100}%` }} />
      </div>

      {welcome && (
        <p className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-soft px-4 py-3 text-sm" role="status">
          <span>Welcome back. Your answers were kept on this device, so you can carry on from here.</span>
          <button type="button" className="underline" onClick={startOver}>
            Start over
          </button>
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          goNext();
        }}
      >
        {step === 0 ? (
          <>
            <h1 className="font-serif text-5xl leading-tight">{isRedo ? "Update your clone" : "Let's build your clone"}</h1>
            <p className="mt-3 text-muted">
              About 5 minutes. First the basics, then a few quick taps, then some questions in your own words. Answer like you&apos;re texting a
              friend: your clone will talk the way you write.
            </p>
            <div className="mt-8 space-y-5">
              <Field label="First name" hint="What your dates will call you.">
                <input className="field" value={basics.name} maxLength={40} autoComplete="given-name" required
                  onChange={(e) => setBasics({ ...basics, name: e.target.value })} />
              </Field>
              {/* Not everyone is a "third-year": master's and PhD students are here too. */}
              <fieldset>
                <legend className="font-medium">{guest ? "Are you a student?" : "Where are you at UChicago?"}</legend>
                <p className="mb-2 text-sm text-muted">
                  {guest ? "Optional. Shown to the person who invited you." : "Optional. Shown to the people you invite and to people in a Match Night room with you."}
                </p>
                <div className="flex flex-wrap gap-2">
                  {LEVELS.map((l) => {
                    const on = basics.standing.level === l.id;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        aria-pressed={on}
                        className={`chip ${on ? "chip-on" : ""}`}
                        // A year belongs to its level, so changing level clears it.
                        onClick={() => setBasics({ ...basics, standing: { ...basics.standing, level: on ? "" : l.id, year: "" } })}
                      >
                        {l.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              {!!level?.years.length && (
                <fieldset>
                  <legend className="font-medium">Which year?</legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {level.years.map((y) => {
                      const on = basics.standing.year === y;
                      return (
                        <button
                          key={y}
                          type="button"
                          aria-pressed={on}
                          className={`chip ${on ? "chip-on" : ""}`}
                          onClick={() => setBasics({ ...basics, standing: { ...basics.standing, year: on ? "" : y } })}
                        >
                          {y}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}
              <Field
                label="What do you study?"
                hint={
                  level?.id === "college"
                    ? "Optional. Your major, e.g. Economics"
                    : level?.id === "other"
                        ? "Optional. Or what you do here, e.g. Postdoc in chemistry"
                        : "Optional. Your program or field, e.g. Computer Science"
                }
              >
                <input
                  className="field"
                  value={basics.standing.field}
                  maxLength={MAX_FIELD}
                  onChange={(e) => setBasics({ ...basics, standing: { ...basics.standing, field: e.target.value } })}
                />
                {line && (
                  <span className="mt-2 block text-sm text-muted">
                    People you invite will see: <span className="text-fg">{line}</span>
                  </span>
                )}
              </Field>
              <Field label="One line about you" hint={guest ? "Optional. Shown to the person who invited you." : "Optional. Shown to the people you invite and to people in a Match Night room with you."}>
                <input className="field" value={basics.bio} maxLength={160}
                  onChange={(e) => setBasics({ ...basics, bio: e.target.value })} />
              </Field>
              <ContactInput value={basics.contact} onChange={(contact) => setBasics({ ...basics, contact })} />
            </div>
          </>
        ) : step === FACTS_STEP ? (
          <>
            <p className="text-sm font-medium text-accent">The quick ones</p>
            <h1 className="mt-2 font-serif text-4xl leading-tight">A few things a date would ask.</h1>
            <p className="mt-2 text-muted">
              Tap what&apos;s true for you. This is how your clone knows whether you smoke or eat meat instead of guessing, and how it can answer
              someone else&apos;s dealbreakers honestly. Skip any you&apos;d rather keep for the real date.
            </p>
            <div className="mt-8 space-y-6">
              {FACTS.map((f) => (
                <fieldset key={f.id}>
                  <legend className="font-medium">{f.q}</legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {f.options.map((o) => {
                      const on = facts[f.id] === o.label;
                      return (
                        <button
                          key={o.label}
                          type="button"
                          aria-pressed={on}
                          className={`chip ${on ? "chip-on" : ""}`}
                          onClick={() => {
                            const rest = { ...facts };
                            delete rest[f.id];
                            setFacts(on ? rest : { ...rest, [f.id]: o.label });
                          }}
                        >
                          {o.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
          </>
        ) : (
          <>
            <p className="text-sm font-medium text-accent">{onFollowUp ? "One more thing" : "In your own words"}</p>
            <label htmlFor="answer" className="mt-2 block font-serif text-4xl leading-tight">
              {onFollowUp ? followUps![fi].q : QUESTIONS[qi].q}
            </label>
            <p className="mt-2 text-muted">{onFollowUp ? followUps![fi].hint : QUESTIONS[qi].hint}</p>
            <textarea
              id="answer"
              key={step}
              autoFocus
              className="field mt-6 min-h-40"
              maxLength={MAX_ANSWER}
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) goNext();
              }}
            />
            <Dictate key={`mic-${step}`} onText={(t) => setCurrent(`${current.trim()} ${t}`.trim().slice(0, MAX_ANSWER))} />
          </>
        )}

        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-warn-soft px-4 py-3 text-warn">
            {error}
          </p>
        )}

        <div className="mt-8 flex items-center justify-between">
          {step > 0 ? (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setWelcome(false);
                setStep(step - 1);
              }}
            >
              Back
            </button>
          ) : (
            <span />
          )}
          <button type="submit" className="btn btn-primary" disabled={!canNext}>
            {followUps !== null && step === lastStep ? "Build my clone" : onFollowUp && !current.trim() ? "Skip" : "Next"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="font-medium">{label}</span>
      <span className="mb-2 block text-sm text-muted">{hint}</span>
      {children}
    </label>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[150px_1fr] sm:gap-4">
      <div className="text-sm font-medium text-muted">{label}</div>
      <div>{children}</div>
    </div>
  );
}
