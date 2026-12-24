// Entrega fotos e áudios, conferindo se a pessoa pode ver cada arquivo.
import { and, eq, inArray, isNull, or } from 'drizzle-orm';
import { db } from '@/db';
import { media, members } from '@/db/schema';
import { check, failure, requireAccount } from '@/server/security';

export const dynamic = 'force-dynamic';
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const me = await requireAccount();
    const { id } = await params;
    const membership = db.select({ id: members.roomId }).from(members).where(eq(members.userId, me.id));
    const [asset] = await db
      .select({ bytes: media.data, mime: media.mime, restricted: media.restricted })
      .from(media)
      .where(
        and(
          eq(media.id, id),
          or(isNull(media.roomId), inArray(media.roomId, membership)),
          // Selfie original, print da Uber e provas de relatos: só o dono e os administradores.
          me.role === 'admin' ? undefined : or(eq(media.restricted, false), eq(media.ownerId, me.id)),
        ),
      );
    check(asset, 'Arquivo não encontrado.', 404);
    const total = asset.bytes.length;
    const headers = new Headers({
      'Content-Type': asset.mime,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      // Cada arquivo tem um endereço único; guardar no aparelho economiza dados. Restritos nunca são guardados.
      'Cache-Control': asset.restricted ? 'private, no-store' : 'private, max-age=604800',
      'Accept-Ranges': 'bytes',
    });
    const range = req.headers.get('range');
    let a = 0,
      b = total - 1;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (match) {
        a = match[1] ? Number(match[1]) : Math.max(0, total - Number(match[2]));
        b = match[1] && match[2] ? Math.min(b, Number(match[2])) : b;
      }
      if (!match || a > b || a >= total)
        return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } });
      headers.set('Content-Range', `bytes ${a}-${b}/${total}`);
    }
    headers.set('Content-Length', String(b - a + 1));
    return new Response(new Uint8Array(asset.bytes.subarray(a, b + 1)), {
      headers,
      status: range ? 206 : 200,
    });
  } catch (e) {
    return failure(e);
  }
}
