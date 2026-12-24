// Primeira abertura do site, códigos de convite e contagem de administradores.
import { randomInt } from 'node:crypto';
import { and, eq, ne, sql } from 'drizzle-orm';
import { db } from '@/db';
import { drivers, posts, rooms } from '@/db/schema';
import { photo } from '@/lib/model';

export const pairKey = (a: string, b: string) => [a, b].sort().join(':');
export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Primeira abertura com o banco vazio: cria a identidade oficial, o grupo geral e as boas-vindas. */
export async function initialize() {
  if ((await db.select({ id: rooms.id }).from(rooms).where(eq(rooms.id, 'geral'))).length) return;
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(842619)`);
    if ((await tx.select({ id: rooms.id }).from(rooms).where(eq(rooms.id, 'geral'))).length) return;
    await tx
      .insert(drivers)
      .values({
        id: 'central',
        name: 'Motora Barretos',
        avatar: '/icone-192.png',
        role: 'admin',
        status: 'aprovado',
      })
      .onConflictDoNothing();
    await tx.insert(rooms).values({
      id: 'geral',
      name: 'Geral Barretos',
      description: 'O ponto de encontro de todos os motoristas da comunidade.',
      photo: photo('cidade'),
      ownerId: 'central',
    });
    await tx
      .insert(posts)
      .values({
        id: 'bem-vindos',
        userId: 'central',
        title: 'Boas-vindas ao Motora Barretos!',
        body: 'Apresente-se no grupo Geral Barretos, ative as notificações em Configurações e leia a página Ajuda. Use o aplicativo sempre com o veículo parado.',
        pinned: true,
      })
      .onConflictDoNothing();
  });
}
const realAdmin = and(
  eq(drivers.role, 'admin'),
  eq(drivers.status, 'aprovado'),
  eq(drivers.blocked, false),
  ne(drivers.id, 'central'),
);
export async function adminCount(reader: Pick<typeof db, 'select'> = db) {
  return (await reader.select({ id: drivers.id }).from(drivers).where(realAdmin)).length;
}
// Sem letras e números que se confundem (0/O, 1/I/L), para o código poder ser ditado.
const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const readableCode = (size: number) =>
  Array.from({ length: size }, () => letters[randomInt(letters.length)]).join('');
export const newInvite = () => `${readableCode(5)}-${readableCode(5)}`;
export async function findInvite(code: string) {
  const clean = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{5}-[A-Z0-9]{5}$/.test(clean)) return null;
  const [owner] = await db
    .select({ id: drivers.id, name: drivers.name })
    .from(drivers)
    .where(and(eq(drivers.inviteCode, clean), eq(drivers.status, 'aprovado'), eq(drivers.blocked, false)));
  return owner ? { ...owner, code: clean } : null;
}
