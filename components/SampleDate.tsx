"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Avatar, DemoTag } from "./Avatar";
import { Bubble, ReportCard } from "./DateRoom";
import type { Sample } from "@/lib/sample";

// A dry run that already happened, played back line by line. It makes no model calls and
// needs no sign-in, so anyone can see what a dry run is before building a clone.

const GAP_MS = 1900; // a beat of "typing", then the line

export function SampleDate({ sample }: { sample: Sample }) {
  const { a, b, events, report } = sample;
  const [shown, setShown] = useState(1); // the opening line is there from the start
  const [playing, setPlaying] = useState(true);
  const bottom = useRef<HTMLDivElement>(null);
  const reportTop = useRef<HTMLDivElement>(null);
  const done = shown >= events.length;
  const next = events[shown];

  useEffect(() => {
    if (!playing || done) return;
    const t = setTimeout(() => setShown((n) => n + 1), GAP_MS);
    return () => clearTimeout(t);
  }, [playing, done, shown]);

  // Follow the conversation down the page, then stop at the top of the report.
  useEffect(() => {
    if (shown <= 1) return;
    if (done) reportTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    else bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [shown, done]);

  const scene = events[Math.min(shown, events.length) - 1].scene;

  return (
    <div className="mx-auto max-w-xl py-4">
      <p className="text-sm font-medium tracking-wide text-muted uppercase">A sample dry run</p>
      <h1 className="mt-1 font-serif text-5xl leading-tight">
        {a.name}&apos;s clone meets {b.name}&apos;s clone
      </h1>
      <p className="mt-3 text-muted">
        {a.name} and {b.name} are made-up students. The date is real: every line is what their two clones wrote, played back a little faster than live.
      </p>

      {/* On a phone the button drops to its own line, so the names don't get squeezed. */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-x-3 gap-y-4">
        <div className="flex items-center gap-3">
          <div className="flex -space-x-3">
            <Avatar name={a.name} photo={a.photo} />
            <Avatar name={b.name} photo={b.photo} />
          </div>
          <div>
            <p className="font-semibold">
              {a.name} &amp; {b.name}
              <DemoTag />
            </p>
            <p className="text-sm text-muted">{done ? "The date's over" : `On the date · scene ${scene} of 2`}</p>
          </div>
        </div>
        {!done && (
          <button
            className="btn btn-ghost px-4 text-sm"
            onClick={() => {
              setPlaying(false);
              setShown(events.length);
            }}
          >
            Skip to the report
          </button>
        )}
      </div>

      <div className="mt-6 space-y-2" aria-live="polite">
        {events.slice(0, shown).map((e, i) =>
          e.speaker === "director" ? (
            <p key={i} className="pop py-3 text-center text-sm text-muted">
              <span className="inline-block rounded-2xl bg-soft px-4 py-2">{e.text}</span>
            </p>
          ) : (
            <Bubble key={i} mine={e.speaker === "a"} label={`${e.speaker === "a" ? a.name : b.name}'s clone`}>
              {e.text}
            </Bubble>
          ),
        )}
        {!done &&
          next &&
          (next.speaker === "director" ? (
            <p className="py-3 text-center text-sm text-muted" role="status">
              Something&apos;s about to happen…
            </p>
          ) : (
            <div className={`flex ${next.speaker === "a" ? "justify-end" : "justify-start"}`} role="status" aria-label={`${next.speaker === "a" ? a.name : b.name}'s clone is typing`}>
              <div className={`typing rounded-2xl px-4 py-3 ${next.speaker === "a" ? "bg-me-soft text-me" : "bg-accent-soft text-accent"}`}>
                <span />
                <span />
                <span />
              </div>
            </div>
          ))}
      </div>
      <div ref={bottom} />

      {done && (
        <div ref={reportTop} className="scroll-mt-16">
          <ReportCard report={report} title={`Before ${a.name} and ${b.name} meet`} />
          <section className="mt-6 rounded-3xl border border-accent/40 bg-card p-6">
            <h2 className="font-serif text-3xl">Now send your own clone</h2>
            <p className="mt-1 text-muted">It takes about five minutes to build. Then invite someone you matched with, or try a demo person first.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/home" className="btn btn-primary">
                Build your clone
              </Link>
              <button
                className="btn btn-ghost"
                onClick={() => {
                  window.scrollTo({ top: 0 });
                  setShown(1);
                  setPlaying(true);
                }}
              >
                Play it again
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
