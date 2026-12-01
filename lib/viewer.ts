import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getInvite, getProfile, type ProfileRow } from "./data";
import { emailStanding } from "./access";

// Who is looking at this page or calling this API, and are they allowed in?
// Dry Run is for UChicago students: the primary email must be on the allowed domain.
// One thing is open wider (lib/access.ts): someone sent an invite link may sign up with
// any verified email, as a guest, to answer it. Every guard below is members-only unless
// it says guests may pass, so a page or route that forgets to choose stays UChicago-only.

const DOMAIN = (process.env.ALLOWED_EMAIL_DOMAIN || "uchicago.edu").toLowerCase();

/**
 * `allowed`: a verified email on the allowed domain, a member. `guest`: a verified email
 * on any other domain. Never both; neither when the email isn't verified.
 */
export type Viewer = { userId: string; allowed: boolean; guest: boolean; profile: ProfileRow | null };

export async function getViewer(): Promise<Viewer | null> {
  const { userId } = await auth();
  if (!userId) return null;
  const user = await currentUser();
  const email = user?.primaryEmailAddress;
  const standing = emailStanding(email?.emailAddress, email?.verification?.status === "verified", DOMAIN);
  const allowed = standing === "member";
  const guest = standing === "guest";
  const profile = allowed || guest ? await getProfile(userId) : null;
  return { userId, allowed, guest, profile };
}

/** For pages: signed in and on the allowed domain, or redirect. */
export async function requireViewer(next: string): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect(`/sign-in?redirect_url=${encodeURIComponent(next)}`);
  if (!v.allowed) redirect("/uchicago-only");
  return v;
}

/** For pages: like requireViewer, and they must have built their clone. */
export async function requireMember(next: string): Promise<Viewer & { profile: ProfileRow }> {
  const v = await requireViewer(next);
  if (!v.profile) redirect(`/interview?next=${encodeURIComponent(next)}`);
  return v as Viewer & { profile: ProfileRow };
}

/**
 * For the pages a guest may use too: their own dry runs, their clone, their profile.
 * A guest with no clone has nothing to see yet: the invite link is their way in.
 */
export async function requirePerson(next: string): Promise<Viewer & { profile: ProfileRow }> {
  const v = await getViewer();
  if (!v) redirect(`/sign-in?redirect_url=${encodeURIComponent(next)}`);
  if (!v.allowed && !v.guest) redirect("/uchicago-only");
  if (!v.profile) redirect(v.allowed ? `/interview?next=${encodeURIComponent(next)}` : "/uchicago-only");
  return v as Viewer & { profile: ProfileRow };
}

/**
 * May this person build (or rebuild) a clone? A member always. A guest only to answer an
 * invite that is still open and isn't their own, or to update the clone they built for one.
 * `inviteToken` is the token from the link they were sent.
 */
export async function mayBuildClone(v: Viewer, inviteToken: string | null): Promise<boolean> {
  if (v.allowed) return true;
  if (!v.guest) return false;
  if (v.profile) return true;
  if (!inviteToken) return false;
  const inv = await getInvite(inviteToken, v.userId);
  return !!inv && inv.status === "invited" && !inv.mine;
}

/**
 * For API routes: the viewer, or a JSON error response to return. Members only, unless
 * `guests` is set: only for what a guest needs to answer an invite and see that dry run.
 */
export async function apiViewer(opts: { needProfile: boolean; guests?: boolean }): Promise<Viewer | Response> {
  const v = await getViewer();
  if (!v) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (!v.allowed && !(opts.guests && v.guest)) {
    return Response.json({ error: v.guest ? `That part of Dry Run is for @${DOMAIN} emails for now.` : `Dry Run is for @${DOMAIN} emails for now.` }, { status: 403 });
  }
  if (opts.needProfile && !v.profile) return Response.json({ error: "Build your clone first." }, { status: 403 });
  return v;
}

export const allowedDomain = DOMAIN;
