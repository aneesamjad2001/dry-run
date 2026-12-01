import Link from "next/link";
import { requireMember } from "@/lib/viewer";
import { cleanNightCode, getNightView } from "@/lib/data";
import { NightRoom } from "@/components/NightRoom";
import { GoogleNotice } from "@/components/GoogleNotice";
import { DIRECT_GOOGLE } from "@/lib/engine";

export const metadata = { title: "Match Night" };

export default async function NightPage({ params }: PageProps<"/night/[code]">) {
  const code = cleanNightCode((await params).code);
  const v = await requireMember(`/night/${code}`);
  const night = await getNightView(code, v.userId);
  if (!night) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <h1 className="font-serif text-4xl">That code doesn&apos;t match a Match Night</h1>
        <p className="mt-3 text-muted">Check the five characters with your host and try again.</p>
        <Link href="/home" className="btn btn-primary mt-8">
          Back to my dry runs
        </Link>
      </div>
    );
  }
  return (
    <>
      {DIRECT_GOOGLE && night.status === "open" && <GoogleNotice className="mx-auto mb-2 max-w-xl" />}
      <NightRoom initial={night} />
    </>
  );
}
