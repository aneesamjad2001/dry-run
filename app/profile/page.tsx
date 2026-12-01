import Link from "next/link";
import { requirePerson } from "@/lib/viewer";
import { photoUrl } from "@/lib/data";
import { Avatar } from "@/components/Avatar";
import { PhotoPicker } from "@/components/PhotoPicker";
import { ContactEditor } from "@/components/ContactEditor";

export const metadata = { title: "My profile" };

// Everything Dry Run holds about me, in one place and only ever shown to me: the card
// another student sees, then what stays between me and my clone. The home page had the
// pieces (a one-line summary, a small round photo); people asked to see the whole thing
// the way a dating app shows you your own profile.
export default async function ProfilePage() {
  const v = await requirePerson("/profile");
  const p = v.profile;
  const c = p.clone;
  const photo = photoUrl(p);
  const taps = p.answers.filter((a) => a.id?.startsWith("fact:") && a.answer);
  const written = p.answers.filter((a) => !a.id?.startsWith("fact:") && a.answer.trim());
  // Clones built before a field existed don't have it: an empty list, never a crash.
  const list = (items: string[] | undefined) => (items ?? []).filter(Boolean);

  return (
    <div className="mx-auto max-w-lg space-y-10 py-4">
      <section>
        <p className="text-sm font-medium uppercase tracking-wide text-muted">Your profile</p>
        <h1 className="mt-1 font-serif text-5xl leading-tight">This is you on Dry Run</h1>
      </section>

      <section>
        <div className="mx-auto max-w-sm overflow-hidden rounded-3xl border border-line bg-card shadow-card">
          {photo ? (
            // A plain <img>: a small private image behind our own route, as in Avatar.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt={`${p.name}'s photo`} width={320} height={320} className="aspect-square w-full bg-soft object-cover" />
          ) : (
            <div className="grid aspect-[4/3] place-items-center bg-soft">
              <Avatar name={p.name} size={128} />
            </div>
          )}
          <div className="p-6">
            <h2 className="font-serif text-4xl leading-tight">{p.name}</h2>
            {p.year && <p className="mt-1 text-muted">{p.year}</p>}
            {p.bio && <p className="mt-4 rounded-2xl rounded-tl-sm bg-soft px-4 py-3">{p.bio}</p>}
          </div>
        </div>
        <p className="mx-auto mt-3 max-w-sm text-center text-sm text-muted">
          This card is what someone else sees of you: a person you invite, or people in a Match Night room with you. The one you&apos;re paired
          with also watches your clone talk to theirs.
        </p>
        <div className="mt-6 rounded-2xl border border-line bg-card p-5">
          <PhotoPicker name={p.name} photo={photo} />
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-card p-5">
        <ContactEditor line={p.contact} />
      </section>

      <section>
        <h2 className="font-serif text-3xl">What your clone knows</h2>
        <p className="mt-1 text-muted">Private. Your clone speaks from this; no other student ever sees it.</p>
        <div className="mt-4 space-y-5 rounded-2xl border border-line bg-card p-6">
          <p className="text-lg">{c.summary}</p>
          {c.looking_for && <Row label="Looking for">{c.looking_for}</Row>}
          {!!list(c.values).length && <Row label="Cares about">{list(c.values).join(" · ")}</Row>}
          {!!list(c.dealbreakers).length && (
            <Row label="Won't budge on">
              <Bullets items={list(c.dealbreakers)} />
            </Row>
          )}
          {c.conflict_style && <Row label="In a disagreement">{c.conflict_style}</Row>}
          {c.money && <Row label="With money">{c.money}</Row>}
          {!!list(c.interests).length && <Row label="Into">{list(c.interests).join(" · ")}</Row>}
          {!!list(c.opinions).length && (
            <Row label="Thinks">
              <Bullets items={list(c.opinions)} />
            </Row>
          )}
          {!!list(c.facts).length && (
            <Row label="Knows for sure">
              <Bullets items={list(c.facts)} />
            </Row>
          )}
          {!!list(c.sample_lines).length && (
            <Row label="Sounds like">
              <div className="flex flex-wrap gap-2">
                {list(c.sample_lines).map((l) => (
                  <span key={l} className="rounded-2xl rounded-br-sm bg-me-soft px-3 py-1.5 text-[15px]">
                    {l}
                  </span>
                ))}
              </div>
            </Row>
          )}
        </div>
      </section>

      {(taps.length > 0 || written.length > 0) && (
        <section>
          <h2 className="font-serif text-3xl">Your answers</h2>
          <p className="mt-1 text-muted">Private. What you told your clone, word for word.</p>
          {taps.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {taps.map((a) => (
                <li key={a.id} className="rounded-full border border-line bg-card px-3 py-1.5 text-sm">
                  <span className="text-muted">{a.question}</span> {a.answer}
                </li>
              ))}
            </ul>
          )}
          {written.length > 0 && (
            <details className="mt-4 rounded-2xl border border-line bg-card p-5">
              <summary className="cursor-pointer font-medium">
                The {written.length} {written.length === 1 ? "question" : "questions"} you answered in your own words
              </summary>
              <dl className="mt-4 space-y-5">
                {written.map((a, i) => (
                  <div key={a.id ?? i}>
                    <dt className="text-sm font-medium text-muted">{a.question}</dt>
                    <dd className="mt-1 whitespace-pre-wrap">{a.answer}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
        </section>
      )}

      <section className="flex flex-wrap gap-3">
        <Link href="/interview" className="btn btn-primary">
          Update my answers
        </Link>
        <Link href="/home" className="btn btn-ghost">
          Back to my dry runs
        </Link>
      </section>
    </div>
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

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="list-disc pl-5">
      {items.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );
}
