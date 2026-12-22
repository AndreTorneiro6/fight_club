import type { Binary } from "mongodb";
import { requireActor } from "@/lib/auth";
import { database } from "@/lib/db";
import { ensure } from "@/lib/rules";
import { failure } from "@/lib/http";
export const runtime = "nodejs";
/** Badge art is club artwork: any signed-in member may see it. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireActor();
    const { id } = await params,
      { db } = await database();
    const image = await db
      .collection<{ _id: string; data: Binary; type: string }>("badgeFiles")
      .findOne({ _id: id });
    ensure(image, "Imagem não encontrada.", 404);
    return new Response(new Uint8Array(image.data.buffer), {
      headers: {
        "Content-Type": image.type,
        // A new upload gets a new id, so this one never changes.
        "Cache-Control": "private, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
      },
    });
  } catch (error) {
    return failure(error);
  }
}
