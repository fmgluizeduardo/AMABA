// Liga e desliga as notificações de cada aparelho.
import { z } from 'zod';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { subscriptions } from '@/db/schema';
import { check, currentToken, digest, failure, requireAccount } from '@/server/security';

function allowedService(address: string) {
  try {
    const url = new URL(address);
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return false;
    const h = url.hostname;
    return (
      h === 'fcm.googleapis.com' ||
      h === 'android.googleapis.com' ||
      h.endsWith('.push.apple.com') ||
      h.endsWith('.push.services.mozilla.com') ||
      h.endsWith('.notify.windows.com')
    );
  } catch {
    return false;
  }
}
const device = z.object({
  action: z.enum(['enable', 'disable', 'status']),
  subscription: z.object({
    endpoint: z.string().max(2048).refine(allowedService),
    keys: z.object({
      p256dh: z.string().regex(/^[a-zA-Z0-9_-]{87}=?$/),
      auth: z.string().regex(/^[a-zA-Z0-9_-]{22}={0,2}$/),
    }),
  }),
});
export async function POST(request: Request) {
  try {
    check(request.headers.get('x-motora') === '1', 'Origem não autorizada.', 403);
    check(Number(request.headers.get('content-length') || 0) < 8000);
    await requireAccount();
    const parsed = device.safeParse(await request.json());
    check(parsed.success, 'O serviço de notificações deste dispositivo não é compatível.');
    const {
      action,
      subscription: { endpoint, keys },
    } = parsed.data;
    const session = digest(await currentToken());
    const id = digest(endpoint);
    const match = and(eq(subscriptions.id, id), eq(subscriptions.session, session));
    if (action === 'status') {
      const [stored] = await db.select({ id: subscriptions.id }).from(subscriptions).where(match);
      return Response.json({ enabled: !!stored });
    }
    if (action === 'enable') {
      await db.transaction(async (tx) => {
        await tx.delete(subscriptions).where(eq(subscriptions.session, session));
        await tx
          .insert(subscriptions)
          .values({ id, session, endpoint, ...keys })
          .onConflictDoUpdate({ target: subscriptions.id, set: { session, ...keys } });
      });
    } else await db.delete(subscriptions).where(match);
    return Response.json({ enabled: action === 'enable' });
  } catch (e) {
    return failure(e);
  }
}
