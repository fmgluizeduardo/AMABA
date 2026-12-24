// Entrar, sair, trocar senha e criar o primeiro administrador.
import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { eq, lt, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { drivers, sessions } from '@/db/schema';
import { activate, emailField, nameField, passwordField } from '@/server/ficha';
import { adminCount, initialize } from '@/server/inicio';
import { cookieOptions, lifetime, localPreview, sessionKey, setupCode } from '@/server/options';
import { log } from '@/server/registro';
import {
  account,
  check,
  currentToken,
  digest,
  failure,
  gateOf,
  matches,
  newToken,
  passwordHash,
  requireApp,
  rightCode,
  throttle,
} from '@/server/security';

const credentials = z.discriminatedUnion('op', [
  z.object({ op: z.literal('login'), email: emailField, password: z.string().min(1).max(128) }),
  z.object({
    op: z.literal('setup'),
    code: z.string().trim().min(1, 'Informe o código do primeiro acesso.').max(128),
    name: nameField,
    email: emailField,
    password: passwordField,
  }),
  z.object({ op: z.literal('password'), old: z.string().min(1).max(128), password: passwordField }),
  z.object({ op: z.literal('logout') }),
]);

export const dynamic = 'force-dynamic';
/** Diz em que situação está quem abriu o aplicativo: aprovado, em análise, recusado ou senha provisória. */
export async function GET() {
  try {
    const user = await account(await currentToken());
    check(user && !user.blocked, 'Entre com seu e-mail e senha.', 401);
    return Response.json(gateOf(user) || { state: 'aprovado' }, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (e) {
    return failure(e);
  }
}

export async function POST(request: NextRequest) {
  try {
    requireApp(request);
    check(Number(request.headers.get('content-length') || 0) < 8000);
    const parsed = credentials.safeParse(await request.json());
    check(parsed.success, parsed.error?.issues[0]?.message || 'Confira os dados.');
    const data = parsed.data;
    const reply = (token: string) => {
      // O token só volta no corpo na prévia local, onde o navegador pode bloquear o cookie.
      const response = NextResponse.json(
        localPreview && token !== 'out' ? { ok: true, token } : { ok: true },
      );
      response.cookies.set(sessionKey, token, cookieOptions(request));
      return response;
    };
    const old = await currentToken();
    if (data.op === 'logout') {
      await db.delete(sessions).where(eq(sessions.token, digest(old)));
      return reply('out');
    }
    throttle(request, 'email' in data ? data.email : data.op);
    const revoked = or(eq(sessions.token, digest(old)), lt(sessions.expires, new Date()));
    const token = newToken();
    const newSession = (userId: string) => ({
      token: digest(token),
      userId,
      expires: new Date(Date.now() + lifetime * 1000),
    });
    if (data.op === 'setup') {
      check(rightCode(data.code, setupCode()), 'Código do primeiro acesso incorreto.', 403);
      await initialize();
      const secret = await passwordHash(data.password);
      await db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(842621)`);
        check(!(await adminCount(tx)), 'O administrador já foi criado. Entre com e-mail e senha.', 403);
        const fields = {
          name: data.name,
          secret,
          role: 'admin' as const,
          status: 'aprovado' as const,
          blocked: false,
          mustChange: false,
        };
        const [user] = await tx
          .insert(drivers)
          .values({ id: randomUUID(), email: data.email, ...fields })
          .onConflictDoUpdate({ target: drivers.email, set: fields })
          .returning({ id: drivers.id, name: drivers.name });
        await activate(tx, user.id);
        await tx.delete(sessions).where(or(revoked, eq(sessions.userId, user.id)));
        await tx.insert(sessions).values(newSession(user.id));
        await log(user, 'Primeiro acesso do administrador', data.email, '', tx);
      });
    } else if (data.op === 'login') {
      const [user] = await db.select().from(drivers).where(eq(drivers.email, data.email));
      check((await matches(data.password, user?.secret)) && user, 'E-mail ou senha incorretos.', 401);
      check(!user.blocked, 'Acesso suspenso. Fale com a administração.', 403);
      await db.transaction(async (tx) => {
        await tx.delete(sessions).where(revoked);
        await tx.insert(sessions).values(newSession(user.id));
        await log(user, 'Entrou no aplicativo', '', '', tx);
      });
    } else {
      const user = await account(old);
      check(
        user && !user.blocked && (await matches(data.old, user.secret)),
        'A senha atual está incorreta.',
        403,
      );
      check(data.old !== data.password, 'Escolha uma senha diferente da atual.');
      const secret = await passwordHash(data.password);
      await db.transaction(async (tx) => {
        await tx.update(drivers).set({ secret, mustChange: false }).where(eq(drivers.id, user.id));
        await tx.delete(sessions).where(eq(sessions.userId, user.id));
        await tx.insert(sessions).values(newSession(user.id));
        await log(user, 'Trocou a própria senha', '', '', tx);
      });
    }
    return reply(token);
  } catch (e) {
    return failure(e);
  }
}
