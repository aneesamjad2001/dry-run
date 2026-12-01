import Link from "next/link";
import { requirePerson } from "@/lib/viewer";
import { listDemoPeople, listMyDates, listMyNights, photoUrl } from "@/lib/data";
import { StartPanel } from "@/components/StartPanel";
import { DeleteClone } from "@/components/DeleteClone";
import { PhotoPicker } from "@/components/PhotoPicker";
import { ContactEditor } from "@/components/ContactEditor";
import { NightStart } from "@/components/NightStart";
import { Avatar, DemoTag } from "@/components/Avatar";

export const metadata = { title: "My dry runs" };

const STATUS: Record<string, string> = {
  invited: "Waiting for them to accept",
  declined: "They passed",
  running: "On the date now",
  done: "Report ready",
};

export default async function Home() {
  const v = await requirePerson("/home");
  // A guest (invited, not a UChicago email) sees their own dry runs and clone. Starting
  // dry runs and Match Night are for UChicago students; the API refuses a guest too.
  const [demos, dates, nights] = await Promise.all([v.guest ? [] : listDemoPeople(), listMyDates(v.userId), v.guest ? [] : listMyNights(v.userId)]);

  return (
    <div className="space-y-12 py-4">
      <section>
        <h1 className="font-serif text-5xl leading-tight">Hi {v.profile.name}.</h1>
        <p className="mt-2 text-muted">{v.guest ? "Your dry runs are below." : "Who should your clone go on a first date with?"}</p>
      </section>

      {v.guest ? (
        <p className="rounded-2xl border border-line bg-soft px-5 py-4 text-[15px]">
          You&apos;re here as a guest, to do a dry run with the person who invited you. Inviting people, demo dates and Match Night are for UChicago
          students for now.
        </p>
      ) : (
        <>
          <StartPanel demos={demos} />

          <NightStart nights={nights} />
        </>
      )}

      {dates.length > 0 && (
        <section>
          <h2 className="font-serif text-3xl">Your dry runs</h2>
          <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
            {dates.map((d) => (
              <li key={d.id}>
                <Link href={`/dates/${d.id}`} className="flex items-center gap-4 px-5 py-4 hover:bg-soft">
                  <Avatar name={d.with} photo={d.photo} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">
                      {d.with}
                      {d.isDemo && <DemoTag />}
                    </span>
                    <span className="block text-sm text-muted">{STATUS[d.status]}</span>
                  </span>
                  <span aria-hidden className="text-muted">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold">Your clone</h2>
        <p className="mt-1 text-[15px] text-muted">{v.profile.clone.summary}</p>
        <div className="mt-5 border-t border-line pt-5">
          <ContactEditor line={v.profile.contact} />
        </div>
        <div className="mt-5 border-t border-line pt-5">
          <PhotoPicker name={v.profile.name} photo={photoUrl(v.profile)} />
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/profile" className="btn btn-ghost">
            See my whole profile
          </Link>
          <Link href="/interview" className="btn btn-ghost">
            Update my answers
          </Link>
          <DeleteClone />
        </div>
      </section>
    </div>
  );
}
