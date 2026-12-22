import { randomUUID } from "node:crypto";
import { Binary } from "mongodb";
import { NextResponse } from "next/server";
import { requireActor, rateLimit } from "@/lib/auth";
import { transaction, validateActorSession } from "@/lib/db";
import { execute } from "@/lib/engine";
import { ensure } from "@/lib/rules";
import { failure, sameOrigin } from "@/lib/http";
import { readLimitedBody } from "@/lib/request-body";
export const runtime = "nodejs";

/** Admin form: badge name plus an optional new image (or its removal). */
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const actor = await requireActor();
    ensure(actor.role === "admin", "Apenas administradores.", 403);
    await rateLimit(`badge:${actor.userId}`, 30);
    const body = await readLimitedBody(request, 1024 * 1024);
    const form = await new Response(body, {
      headers: { "Content-Type": request.headers.get("content-type") ?? "" },
    }).formData();
    const file = form.get("image");
    let upload: { id: string; data: Buffer; type: string } | undefined;
    if (file instanceof File && file.size > 0) {
      ensure(file.size <= 512 * 1024, "A imagem deve ter no máximo 512 KB.");
      const data = Buffer.from(await file.arrayBuffer());
      const type =
        data[0] === 0xff && data[1] === 0xd8
          ? "image/jpeg"
          : data
                .subarray(0, 8)
                .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
            ? "image/png"
            : data.subarray(0, 4).toString() === "RIFF" &&
                data.subarray(8, 12).toString() === "WEBP"
              ? "image/webp"
              : null;
      ensure(type, "Usa uma imagem JPG, PNG ou WebP.");
      upload = { id: randomUUID(), data, type };
    }
    await transaction(async (s, db, session) => {
      await validateActorSession(actor, db, session);
      execute(s, actor, {
        type: "admin.gamification.badge",
        expectedVersion: Number(form.get("expectedVersion")),
        badge: form.get("badge"),
        name: String(form.get("name") ?? ""),
        image: upload?.id ?? (form.get("removeImage") ? null : undefined),
      });
      // ponytail: replaced images stay stored; prune if they ever add up.
      if (upload)
        await db.collection("badgeFiles").insertOne(
          {
            _id: upload.id as never,
            data: new Binary(upload.data),
            type: upload.type,
            createdAt: new Date().toISOString(),
            owner: actor.userId,
          },
          { session },
        );
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
