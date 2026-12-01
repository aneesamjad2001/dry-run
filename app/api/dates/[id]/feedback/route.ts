import { answerMet, flagLine, rateClone } from "@/lib/data";
import { apiViewer } from "@/lib/viewer";
import { errorResponse, readJson } from "@/lib/api";

// What a person says about a finished dry run. One of:
//   { rating: 1..5 }                "did your clone sound like you?"
//   { line: number, notMe: bool }   "that's not me", on a line their own clone said
//   { met: "yes"|"not_yet"|"no" }   "did you two meet?", once both said yes
export async function POST(req: Request, ctx: RouteContext<"/api/dates/[id]/feedback">) {
  const v = await apiViewer({ needProfile: true, guests: true });
  if (v instanceof Response) return v;
  const { id } = await ctx.params;
  const body = await readJson(req);
  try {
    if ("rating" in body) return Response.json(await rateClone(id, v.userId, body.rating));
    if ("line" in body) return Response.json(await flagLine(id, v.userId, body.line, body.notMe));
    if ("met" in body) return Response.json(await answerMet(id, v.userId, body.met));
    return Response.json({ error: "Nothing to save." }, { status: 400 });
  } catch (err) {
    return errorResponse(err);
  }
}
