// Entrega os dados que o motorista pode ver e o histórico das conversas.
import { NextRequest } from 'next/server';
import { history, livePart, snapshot } from '@/server/data';
import { revision } from '@/server/live';
import { check, failure, requireAccount } from '@/server/security';

export const dynamic = 'force-dynamic';
export async function GET(request: NextRequest) {
  try {
    const account = await requireAccount();
    const query = request.nextUrl.searchParams;
    const room = query.get('room');
    const known = query.get('rev');
    const before = Number(query.get('before'));
    check(Number.isInteger(before) && before >= 0 && before <= 2147483647);
    const data = room
      ? await history(room, account.id, before)
      : known && known === (await revision())
        ? await livePart(account)
        : await snapshot(account);
    return Response.json(data, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    return failure(e);
  }
}
