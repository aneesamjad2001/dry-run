import { redirect } from "next/navigation";
import { getViewer, mayBuildClone } from "@/lib/viewer";
import { inviteTokenIn } from "@/lib/access";
import { parseContact, parseStanding, unpackAnswers } from "@/lib/questions";
import { Interview } from "@/components/Interview";

export const metadata = { title: "Build your clone" };

function safeNext(n: string | string[] | undefined): string | null {
  // Same-origin paths only: reject "//x", "/\\x" and control characters, which browsers
  // can treat as another site.
  if (typeof n !== "string" || !/^\/[A-Za-z0-9_\-/?=&%.]*$/.test(n) || n.startsWith("//")) return null;
  return n;
}

export default async function InterviewPage({ searchParams }: PageProps<"/interview">) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const here = `/interview${next ? `?next=${encodeURIComponent(next)}` : ""}`;
  const v = await getViewer();
  if (!v) redirect(`/sign-in?redirect_url=${encodeURIComponent(here)}`);
  // UChicago students always. Anyone else only to answer the invite they came from
  // (`next` is that invite's page), or to update the clone they built for one.
  const invite = inviteTokenIn(next);
  if (!(await mayBuildClone(v, invite))) redirect("/uchicago-only");
  const p = v.profile;
  const saved = unpackAnswers(p?.answers ?? []);
  return (
    <Interview
      next={next}
      isRedo={!!p}
      invite={v.guest ? invite : null}
      guest={v.guest}
      draftKey={v.userId}
      initial={{
        name: p?.name ?? "",
        standing: parseStanding(p?.year ?? ""),
        bio: p?.bio ?? "",
        contact: parseContact(p?.contact ?? ""),
        answers: saved.core,
        facts: saved.facts,
      }}
    />
  );
}
