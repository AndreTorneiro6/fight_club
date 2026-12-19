import { readFile } from "node:fs/promises";
import path from "node:path";
import { requireActor } from "@/lib/auth";
import { regulationFile } from "@/lib/club-regulation";
import { failure } from "@/lib/http";
export const runtime = "nodejs";
export async function GET() {
  try {
    await requireActor();
    const bytes = await readFile(
      path.join(process.cwd(), "templates", regulationFile),
    );
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="Regulamento_Fight_Club.pdf"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    return failure(e);
  }
}
