import { cleanNightCode, getNightView, joinNight, leaveNight, reopenNight, stepNight } from "@/lib/data";
import { apiViewer } from "@/lib/viewer";
import { errorResponse, readJson } from "@/lib/api";

// Reading one person's profile against the room is a smart-model call; give it room.
export const maxDuration = 120;

async function view(code: string, userId: string) {
  const night = await getNightView(code, userId);
  return night ? Response.json(night) : Response.json({ error: "That code doesn't match a Match Night." }, { status: 404 });
}

export async function GET(_req: Request, ctx: RouteContext<"/api/nights/[code]">) {
  const v = await apiViewer({ needProfile: true });
  if (v instanceof Response) return v;
  try {
    return await view(cleanNightCode((await ctx.params).code), v.userId);
  } catch (err) {
    return errorResponse(err);
  }
}

// { action: "join", iAm?, openTo? } | { action: "leave" } | { action: "next" } (host: close the room / do the next bit of matching)
// | { action: "again" } (host: open the next round)
export async function POST(req: Request, ctx: RouteContext<"/api/nights/[code]">) {
  const v = await apiViewer({ needProfile: true });
  if (v instanceof Response) return v;
  const code = cleanNightCode((await ctx.params).code);
  const body = await readJson(req);
  try {
    if (body.action === "join") await joinNight(code, v.profile!, body.iAm, body.openTo);
    else if (body.action === "leave") await leaveNight(code, v.userId);
    else if (body.action === "next") await stepNight(code, v.userId);
    else if (body.action === "again") await reopenNight(code, v.userId);
    else return Response.json({ error: "Unknown action." }, { status: 400 });
    return await view(code, v.userId);
  } catch (err) {
    return errorResponse(err);
  }
}
