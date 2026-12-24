// Livro de registros: grava quem fez, o quê, quando, de qual rede e aparelho.
import { headers } from 'next/headers';
import { db } from '@/db';
import { audit } from '@/db/schema';

type Writer = Pick<typeof db, 'insert'>;
/** Endereço de rede e aparelho de quem fez a ação, guardados nos alarmes, relatos e registros. */
export async function origin() {
  const h = await headers();
  return {
    ip: (h.get('x-real-ip') || h.get('x-forwarded-for')?.split(',')[0] || '').trim().slice(0, 60),
    device: (h.get('user-agent') || '').slice(0, 300),
  };
}
/** Acrescenta uma linha ao livro de registros. Use a mesma transação da ação sempre que houver uma. */
export async function log(
  actor: { id: string; name: string } | null,
  action: string,
  target = '',
  details = '',
  writer: Writer = db,
) {
  await writer.insert(audit).values({
    actorId: actor?.id,
    actorName: actor?.name || 'Visitante',
    action,
    target: target.slice(0, 200),
    details: details.slice(0, 2000),
    ...(await origin()),
  });
}
