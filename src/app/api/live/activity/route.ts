import { requireDeveloper } from "@/lib/auth/viewer";
import { sealActivity } from "@/lib/realtime/activity";

const noStore = { "Cache-Control": "private, no-store" };

/**
 * Renewal endpoint for the sealed live query.
 *
 * A sealed query expires. The browser calls this route to get a fresh one for the
 * same workspace. It is a Route Handler, not a server action, because actions run
 * one at a time and a renewal must not queue behind a pending write.
 */
export async function POST() {
  let developer;
  try {
    developer = await requireDeveloper();
  } catch {
    return Response.json({ error: "UNAUTHENTICATED" }, { status: 401, headers: noStore });
  }

  const sealed = await sealActivity(developer.workspace.id);
  return Response.json(sealed, { headers: noStore });
}
