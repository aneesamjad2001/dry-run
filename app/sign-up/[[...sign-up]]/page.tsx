import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { inviteTokenIn } from "@/lib/access";

export const metadata = { title: "Sign up" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Someone answering an invite may use any email; everyone else needs a UChicago one.
  const back = (await searchParams).redirect_url;
  // Either straight from the invite page, or from the interview that invite sent them to.
  const viaInterview = typeof back === "string" && back.startsWith("/interview?") ? new URLSearchParams(back.slice(back.indexOf("?") + 1)).get("next") : null;
  const invited = typeof back === "string" && (inviteTokenIn(back) !== null || inviteTokenIn(viaInterview) !== null);
  return (
    <div className="flex flex-col items-center gap-5 py-6">
      {invited ? (
        <p className="max-w-sm rounded-2xl border border-accent/40 bg-accent-soft px-4 py-3 text-center text-[15px]">
          <strong>You were invited.</strong> Use any email to answer: you don&apos;t need to be a UChicago student.
        </p>
      ) : (
        <p className="max-w-sm rounded-2xl border border-accent/40 bg-accent-soft px-4 py-3 text-center text-[15px]">
          <strong>UChicago students only, for now.</strong> Use your <strong>@uchicago.edu</strong> email. Gmail and other addresses won&apos;t get
          in, unless someone sent you an invite link: then open that link.
        </p>
      )}
      <SignUp />
      <Link href="/" className="text-sm font-medium text-muted underline hover:text-fg">
        ← Back to the home page
      </Link>
    </div>
  );
}
