import "server-only";
import { str } from "./api";
import { cleanFacts, cleanStanding, contactLine, contactWorks, MAX_ANSWER, MAX_FOLLOW_UPS, MIN_ANSWER, QUESTIONS, standingFact, standingLine, type FactChoices } from "./questions";

// Reads and checks what the interview form sends. Both interview routes use it, so the
// follow-up interviewer and the clone builder see exactly the same, validated answers.

export type InterviewInput = {
  name: string;
  year: string; // the line under their name: where they are at the university
  about: string[]; // the same as a sentence for the clone (empty if they said nothing)
  bio: string;
  contact: string;
  core: string[];
  facts: FactChoices;
  followUps: { question: string; answer: string }[];
};

export function readInterview(body: Record<string, unknown>): InterviewInput | { error: string } {
  const name = str(body.name, 40);
  if (!name) return { error: "Add your first name." };
  // Names go into prompts and regexes: letters (any language), spaces, ' - . only.
  if (!/^[\p{L}][\p{L} '.-]*$/u.test(name)) return { error: "Use letters only in your name." };

  const raw = Array.isArray(body.answers) ? body.answers : [];
  if (raw.length !== QUESTIONS.length) return { error: "Answer every question." };
  const core = QUESTIONS.map((_, i) => str(raw[i], MAX_ANSWER));
  if (core.some((a) => a.length < MIN_ANSWER)) return { error: "One of the questions still needs an answer." };

  // Follow-ups are optional: keep the ones they answered.
  const followUps = (Array.isArray(body.followUps) ? body.followUps : [])
    .slice(0, MAX_FOLLOW_UPS)
    .map((f) => {
      const o = (f && typeof f === "object" ? f : {}) as Record<string, unknown>;
      return { question: str(o.question, 240), answer: str(o.answer, MAX_ANSWER) };
    })
    .filter((f) => f.question && f.answer.length >= MIN_ANSWER);

  // Where they are at the university: taps and a few words (`standing`). An older page
  // still open in someone's browser sends the old free-text line (`year`) instead.
  const standing = body.standing && typeof body.standing === "object" ? cleanStanding(body.standing) : null;
  const fact = standing ? standingFact(standing) : null;

  const contact = readContact(body);
  if (typeof contact !== "string") return contact;

  return {
    name,
    year: standing ? standingLine(standing) : str(body.year, 60),
    about: fact ? [fact] : [],
    bio: str(body.bio, 160),
    contact,
    core,
    facts: cleanFacts(body.facts),
    followUps,
  };
}

/**
 * How a match reaches them, as the line a match will see. It has to say who they are
 * there: "instagram" alone is turned away. An older page still open in someone's browser
 * sends free text (`contact`) instead of a way and a value (`reach`); it gets the same check.
 */
export function readContact(body: Record<string, unknown>): string | { error: string } {
  if (body.reach && typeof body.reach === "object") {
    const r = body.reach as Record<string, unknown>;
    const made = contactLine({ way: str(r.way, 20), value: str(r.value, 100) });
    return "line" in made ? made.line : { error: made.error };
  }
  const line = str(body.contact, 120);
  return contactWorks(line) ? line : { error: "Add how a match can reach you: your handle, number or email, not just the name of the app." };
}
