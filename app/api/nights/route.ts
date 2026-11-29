import { createNight } from "@/lib/data";
import { apiViewer } from "@/lib/viewer";
import { errorResponse, readJson, str } from "@/lib/api";

// Open a Match Night room. The code that comes back is what people type to join.
export async function POST(req: Request) {
  const v = await apiViewer({ needProfile: true });
  if (v instanceof Response) return v;
  const body = await readJson(req);
  try {
    return Response.json({ code: await createNight(v.profile!, str(body.name, 60)) });
  } catch (err) {
    return errorResponse(err);
  }
}
