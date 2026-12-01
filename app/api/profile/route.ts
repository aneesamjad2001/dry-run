import { buildProfile } from "@/lib/engine";
import { DAILY_BUILD_LIMIT, deleteProfile, saveProfile, takeQuota, updateContact } from "@/lib/data";
import { apiViewer, mayBuildClone } from "@/lib/viewer";
import { errorResponse, GUEST_NEEDS_INVITE, readJson, str } from "@/lib/api";
import { readContact, readInterview } from "@/lib/interview";
import { factLines, packAnswers } from "@/lib/questions";

export const maxDuration = 120;

// Build (or rebuild) my clone from the interview, and return it so I can check it.
export async function POST(req: Request) {
  const v = await apiViewer({ needProfile: false, guests: true });
  if (v instanceof Response) return v;
  const body = await readJson(req);
  // A guest builds a clone only to answer an invite that is still open ({ invite: token }).
  if (!(await mayBuildClone(v, str(body.invite, 64) || null))) return Response.json({ error: GUEST_NEEDS_INVITE }, { status: 403 });
  const i = readInterview(body);
  if ("error" in i) return Response.json({ error: i.error }, { status: 400 });

  try {
    await takeQuota(v.userId, "builds", DAILY_BUILD_LIMIT, "You've rebuilt your clone a lot today. Try again tomorrow.");
    const answers = packAnswers(i.core, i.followUps, i.facts);
    // The model reads what they typed; what they tapped goes in as plain sentences.
    const typed = answers.filter((a) => !a.id?.startsWith("fact:"));
    const clone = await buildProfile(i.name, typed, [...i.about, ...factLines(i.facts)], v.allowed);
    await saveProfile(v.userId, { name: i.name, year: i.year, bio: i.bio, contact: i.contact, answers, clone });
    return Response.json({ clone });
  } catch (err) {
    return errorResponse(err);
  }
}

// Change how a match reaches me, without rebuilding my clone. { reach: { way, value } }
export async function PATCH(req: Request) {
  const v = await apiViewer({ needProfile: true, guests: true });
  if (v instanceof Response) return v;
  const contact = readContact(await readJson(req));
  if (typeof contact !== "string") return Response.json({ error: contact.error }, { status: 400 });
  try {
    await updateContact(v.userId, contact);
    return Response.json({ contact });
  } catch (err) {
    return errorResponse(err);
  }
}

// Delete my clone and every dry run I was part of.
export async function DELETE() {
  const v = await apiViewer({ needProfile: true, guests: true });
  if (v instanceof Response) return v;
  try {
    await deleteProfile(v.userId);
    return Response.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
