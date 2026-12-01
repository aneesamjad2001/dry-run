import Image from "next/image";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";

const PHOTOS = {
  laugh: {
    src: "https://images.unsplash.com/photo-1564858625447-278284a4d574?w=1200&q=80&auto=format&fit=crop",
    alt: "Two students laughing together at a cafe counter",
    credit: "Tito Ferreira",
    page: "https://unsplash.com/photos/man-and-woman-sitting-and-laughing-RtSa0uuWrqI",
  },
  walk: {
    src: "https://images.unsplash.com/photo-1764540707789-a92971f77f38?w=900&q=80&auto=format&fit=crop",
    alt: "A couple walking down a snowy sidewalk in downtown Chicago",
    credit: "William Hadley",
    page: "https://unsplash.com/photos/two-people-walk-down-a-snowy-city-street-bPSv_fc_l_Y",
  },
  mugs: {
    src: "https://images.unsplash.com/photo-1548051072-b34898021f8b?w=900&q=80&auto=format&fit=crop",
    alt: "Two people holding coffee mugs across a wooden table",
    credit: "Jonathan J. Castellon",
    page: "https://unsplash.com/photos/two-person-holding-ceramic-mugs-with-coffee-be8AmxavYp8",
  },
};

// Each finding was read at its source on 30 November 2026; docs/research.md has the rest.
const WHY = [
  {
    choice: "It starts after you match.",
    finding: "Three-quarters of Hinge daters surveyed have been stuck in chats that never turned into dates. That is the moment a dry run is for.",
    source: "Hinge, 2026: a survey of 700+ people testing its date ideas",
    href: "https://hinge.co/newsroom/date-ideas-feature",
  },
  {
    choice: "There is nobody to swipe through.",
    finding: "Across three studies, people got pickier with every profile they saw: the chance of a yes fell 27% from the first to the last.",
    source: "Pronk & Denissen, 2020, Social Psychological and Personality Science",
    href: "https://doi.org/10.1177/1948550619866189",
  },
  {
    choice: "There is no score.",
    finding: "In two speed-dating studies, more than 100 answers from each person could not predict which pairs would click.",
    source: "Joel, Eastwick & Finkel, 2017, Psychological Science",
    href: "https://doi.org/10.1177/0956797617714580",
  },
];

export default async function Landing() {
  // Signed-in people can read this page too: the logo always brings you back here.
  const { userId } = await auth();
  const signedIn = !!userId;

  return (
    <div className="space-y-20 py-4">
      <section className="grid items-center gap-10 md:grid-cols-[1.1fr_0.9fr]">
        <div>
          <h1 className="font-serif text-6xl leading-[0.95] sm:text-7xl">
            A first date <em className="text-accent">before</em> the first date.
          </h1>
          <p className="mt-6 text-lg">
            <strong>Matched with someone, but the chat is going nowhere?</strong> Send them a Dry Run. Your clones go on a first date, and you both get
            a real reason to meet: where you click, where you&apos;d clash, and what to talk about.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link href="/home" className="btn btn-primary">
              {signedIn ? "Go to my dry runs" : "Try a dry run"}
            </Link>
            <Link href="/sample" className="btn btn-ghost">
              Watch a sample date
            </Link>
            <span className="text-sm text-muted">Free · about 5 minutes</span>
          </div>
          {!signedIn && (
            <p className="mt-5 inline-flex items-start gap-3 rounded-2xl border border-accent/40 bg-accent-soft px-4 py-3 text-[15px]">
              <span aria-hidden>🎓</span>
              <span>
                <strong>UChicago students only, for now.</strong> You&apos;ll sign in with your <strong>@uchicago.edu</strong> email, so everyone
                here is a real classmate. Other emails won&apos;t work yet.
              </span>
            </p>
          )}
        </div>
        <div className="relative">
          <Image
            src={PHOTOS.laugh.src}
            alt={PHOTOS.laugh.alt}
            width={1200}
            height={800}
            priority
            sizes="(min-width: 768px) 340px, 100vw"
            className="aspect-[4/5] w-full rounded-3xl object-cover shadow-card"
          />
          <div className="absolute -bottom-6 -left-4 w-max max-w-[92%] sm:max-w-none rounded-2xl border border-line bg-card px-4 py-3 text-sm shadow-card sm:-left-8">
            <p className="text-xs font-medium text-muted">Before you meet Sam</p>
            <div className="mt-2 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2">
              <span className="whitespace-nowrap rounded-full bg-good-soft px-2.5 py-1 text-center text-xs font-semibold leading-none text-good">
                You click
              </span>
              <span className="leading-snug sm:whitespace-nowrap">Both love the lake at 6am</span>
              <span className="whitespace-nowrap rounded-full bg-warn-soft px-2.5 py-1 text-center text-xs font-semibold leading-none text-warn">
                Talk about
              </span>
              <span className="leading-snug sm:whitespace-nowrap">Saving vs. that $300 trip</span>
            </div>
          </div>
        </div>
      </section>

      <section>
        <h2 className="font-serif text-4xl">How it works</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            ["Tell us who you are", "About five minutes: a few taps, then questions in your own words, typed or spoken. Your clone learns what you care about, what you won't budge on, and how you text."],
            ["Send the link to your match", "When they build their clone too, the two clones meet up. You can watch it happen."],
            ["Get a reason to meet", "Where you click, where you'd clash, three things to ask each other. If you both say yes, you swap numbers."],
          ].map(([t, d], i) => (
            <li key={t} className="rounded-2xl border border-line bg-card p-5">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-accent text-sm font-bold text-white">{i + 1}</span>
              <h3 className="mt-3 font-semibold">{t}</h3>
              <p className="mt-1 text-[15px] text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid items-center gap-8 md:grid-cols-2">
        <Image
          src={PHOTOS.mugs.src}
          alt={PHOTOS.mugs.alt}
          width={900}
          height={600}
          sizes="(min-width: 768px) 360px, 100vw"
          className="aspect-[4/3] w-full rounded-3xl object-cover"
        />
        <div>
          <h2 className="font-serif text-4xl">Why not just a compatibility quiz?</h2>
          <p className="mt-4">
            A quiz tells you whether you match <em>on paper</em>. But everyone says they&apos;re &ldquo;easygoing about money&rdquo; until a friend
            invites you both on a $300 weekend. A dry run puts your clones in that moment and shows how it actually plays out.{" "}
            <Link href="/sample" className="underline">
              Watch one play out.
            </Link>
          </p>
          <p className="mt-3">
            Your clone works only from what you told it. If your date asks something you didn&apos;t, it&apos;s meant to say &ldquo;ask me in
            person&rdquo;, and the report lists what&apos;s still to find out. It can still slip on small talk, which is why you get the whole
            conversation and not just a verdict.
          </p>
          <p className="mt-3">
            And there&apos;s no score. A dry run is a rehearsal, not a prediction: you get something to talk about, and the rest is up to you two.
          </p>
        </div>
      </section>

      <section>
        <h2 className="font-serif text-4xl">Why it works this way</h2>
        <p className="mt-3 text-muted">Three choices we made, and the finding behind each.</p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-3">
          {WHY.map((w) => (
            <li key={w.choice} className="flex flex-col rounded-2xl border border-line bg-card p-5">
              <h3 className="font-semibold">{w.choice}</h3>
              <p className="mt-2 flex-1 text-[15px]">{w.finding}</p>
              <a className="mt-3 text-xs text-muted underline" href={w.href}>
                {w.source}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid items-center gap-8 md:grid-cols-[1fr_0.8fr]">
        <div>
          <h2 className="font-serif text-4xl">Your clone stays yours</h2>
          <ul className="mt-4 space-y-2">
            {[
              "Clones only ever talk to each other. They never message a real person.",
              "Nothing happens until both of you say yes to the dry run.",
              "Your answers stay private. Your match sees the conversation, never your profile, and your clone only shares what you'd bring up on a date.",
              "Your contact info is shared only if you both want to meet.",
              "Delete your clone any time.",
            ].map((r) => (
              <li key={r} className="flex gap-3">
                <span className="text-good" aria-hidden>
                  ✓
                </span>
                {r}
              </li>
            ))}
          </ul>
          <Link href="/home" className="btn btn-primary mt-8">
            {signedIn ? "Go to my dry runs" : "Build your clone"}
          </Link>
          {!signedIn && <p className="mt-3 text-sm text-muted">You&apos;ll need a @uchicago.edu email to sign in.</p>}
        </div>
        <Image
          src={PHOTOS.walk.src}
          alt={PHOTOS.walk.alt}
          width={900}
          height={1200}
          sizes="(min-width: 768px) 300px, 100vw"
          className="aspect-[4/5] w-full rounded-3xl object-cover"
        />
      </section>

      <footer className="border-t border-line pt-6 text-xs text-muted">
        Photos on Unsplash by{" "}
        {Object.values(PHOTOS).map((p, i, all) => (
          <span key={p.page}>
            <a className="underline" href={p.page}>
              {p.credit}
            </a>
            {i < all.length - 1 ? ", " : "."}
          </span>
        ))}{" "}
        Dry Run is a student project for Design, Build, Ship at UChicago.
      </footer>
    </div>
  );
}
