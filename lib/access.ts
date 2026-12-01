// Who gets in, as plain rules with no imports, so they can be tested without Clerk.
//
// Dry Run is for UChicago students: a verified email on the allowed domain makes a
// "member", who can do everything. One thing is open wider. The product is the step
// between matching and meeting, and a match from Hinge is often not a UChicago student,
// so someone who was sent an invite link may sign up with any verified email. They are a
// "guest": they can build a clone to answer that invite, watch the dry run and read the
// report, and nothing else. No inviting, no demo dates, no Match Night.

export type Standing = "member" | "guest" | "none";

/** `verified` is whether the email provider confirmed they own the address. */
export function emailStanding(email: string | null | undefined, verified: boolean, domain: string): Standing {
  if (!email || !verified) return "none";
  const at = email.lastIndexOf("@");
  if (at < 1) return "none";
  return email.slice(at + 1).toLowerCase() === domain.toLowerCase() ? "member" : "guest";
}

/** The invite token in a path like "/i/abc123", or null. Tokens are what createInvite makes. */
export function inviteTokenIn(path: string | null | undefined): string | null {
  const m = /^\/i\/([A-Za-z0-9_-]{10,64})$/.exec(path ?? "");
  return m ? m[1] : null;
}
