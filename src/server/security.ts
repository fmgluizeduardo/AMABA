// Senhas, sessões, níveis de acesso e limite de tentativas.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies, headers } from 'next/headers';
import { and, eq, gt } from 'drizzle-orm';
import { db } from '@/db';
import { drivers, sessions } from '@/db/schema';
import type { NextRequest } from 'next/server';
import type { Gate } from '@/lib/model';
import { localPreview, sessionHeader, sessionKey } from './options';

export type Account = typeof drivers.$inferSelect;
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
export function check(
  condition: unknown,
  message = 'Não foi possível realizar essa operação.',
  status = 400,
): asserts condition {
  if (!condition) throw new ApiError(message, status);
}
export function failure(error: unknown) {
  if (error instanceof ApiError) return Response.json({ error: error.message }, { status: error.status });
  const pg = (error as { cause?: { code?: string } })?.cause;
  if (pg?.code === '23505')
    return Response.json({ error: 'Já existe um cadastro com esses dados.' }, { status: 409 });
  if (pg?.code === '23503')
    return Response.json({ error: 'Este item não está mais disponível.' }, { status: 404 });
  console.error(
    'Falha na comunidade',
    pg?.code || (error instanceof Error ? error.name : 'erro inesperado'),
  );
  return Response.json({ error: 'Não foi possível concluir. Tente novamente.' }, { status: 500 });
}

export const digest = (key: string) => createHash('sha256').update(key).digest('hex');
export const newToken = () => randomBytes(32).toString('hex');
export async function currentToken() {
  const fromHeader = localPreview ? (await headers()).get(sessionHeader) : null;
  return fromHeader || ((await cookies()).get(sessionKey)?.value ?? '');
}
export async function account(token: string) {
  if (!token || token === 'out' || token.length > 120) return null;
  const [result] = await db
    .select({ user: drivers })
    .from(sessions)
    .innerJoin(drivers, eq(drivers.id, sessions.userId))
    .where(and(eq(sessions.token, digest(token)), gt(sessions.expires, new Date())));
  return result?.user ?? null;
}
/** Motivo pelo qual a pessoa entrou com senha, mas ainda não pode ver a comunidade. */
export function gateOf(user: Account): Gate | null {
  const state = user.status !== 'aprovado' ? user.status : user.mustChange ? 'senha' : null;
  if (!state) return null;
  const { name, city, car, carYear, carColor, plate, platforms, periods } = user;
  return {
    state,
    name,
    note: user.reviewNote,
    ficha: { name, email: user.email || '', city, car, carYear, carColor, plate, platforms, periods },
  };
}
/** Toda operação da comunidade passa por aqui: conta aprovada, ativa e com senha própria. */
export async function requireAccount() {
  const user = await account(await currentToken());
  check(user && !user.blocked && !gateOf(user), 'Sua sessão não está disponível. Entre novamente.', 401);
  return user;
}
export async function requireAdmin() {
  const user = await requireAccount();
  check(user.role === 'admin', 'Somente administradores podem fazer isso.', 403);
  return user;
}
export function requireApp(request: Request) {
  check(request.headers.get('x-motora') === '1', 'Origem não autorizada.', 403);
}
const attempts = new Map<string, { until: number; count: number }>();
// Limite por pessoa, com teto maior por rede: o grupo inteiro pode estar no mesmo endereço.
export function throttle(req: NextRequest, subject: string, perSubject = 15) {
  const ip = req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0] || 'local';
  const now = Date.now();
  for (const [key, entry] of attempts) if (entry.until < now) attempts.delete(key);
  for (const [key, limit] of [
    [ip, 200],
    [`${ip}|${subject.toLowerCase()}`, perSubject],
  ] as const) {
    const entry = attempts.get(key) || { until: now + 300000, count: 0 };
    attempts.set(key, entry);
    check(++entry.count <= limit, 'Muitas tentativas. Aguarde alguns minutos.', 429);
  }
}
const derive = promisify(scrypt);
export async function passwordHash(password: string) {
  const salt = randomBytes(16).toString('hex');
  const hash = (await derive(password, salt, 64)) as Buffer;
  return `${salt}:${hash.toString('hex')}`;
}
export async function matches(password: string, stored: string | null | undefined) {
  const [salt, value] = (stored || '').split(':');
  const actual = (await derive(password, salt || 'invalid', 64)) as Buffer;
  return !!value && timingSafeEqual(actual, Buffer.from(value, 'hex'));
}
export const rightCode = (value: string, expected?: string) =>
  !!expected && timingSafeEqual(Buffer.from(digest(value.trim())), Buffer.from(digest(expected)));
