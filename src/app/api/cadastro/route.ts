// Recebe a ficha de quem foi convidado e o reenvio de fichas corrigidas.
import { randomUUID } from 'node:crypto';
import { after, NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { drivers, sessions } from '@/db/schema';
import { fichaFields, passwordField, readForm, savePhotos } from '@/server/ficha';
import { discard, document } from '@/server/files';
import { findInvite } from '@/server/inicio';
import { notify } from '@/server/live';
import { cookieOptions, lifetime, localPreview, sessionKey } from '@/server/options';
import { pushAdmins } from '@/server/push';
import { log } from '@/server/registro';
import {
  account,
  check,
  currentToken,
  digest,
  failure,
  newToken,
  passwordHash,
  requireApp,
  throttle,
} from '@/server/security';

const consent = z.literal(true, 'É preciso autorizar o uso dos dados para enviar o cadastro.');
const schema = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('apply'),
    code: z.string().max(30),
    password: passwordField,
    consent,
    ...fichaFields,
  }),
  z.object({ op: z.literal('resend'), consent, ...fichaFields }),
]);

/** Confere um código de convite digitado à mão. */
export async function GET(request: NextRequest) {
  try {
    throttle(request, 'convite', 40);
    const invite = await findInvite(request.nextUrl.searchParams.get('convite') || '');
    check(invite, 'Convite não encontrado. Peça um novo a quem convidou você.', 404);
    return Response.json({ code: invite.code, name: invite.name });
  } catch (e) {
    return failure(e);
  }
}

/** Pedido de entrada. A conta nasce "pendente" e só um administrador pode aprovar. */
export async function POST(request: NextRequest) {
  try {
    requireApp(request);
    throttle(request, 'cadastro', 30);
    const { data, selfie, proof } = await readForm(request, schema);
    if (data.op === 'resend') {
      const user = await account(await currentToken());
      check(
        user && !user.blocked && user.status === 'recusado',
        'Este cadastro não pode ser reenviado.',
        403,
      );
      check(selfie || user.selfie, 'Tire uma selfie atualizada.');
      check(proof || user.proof, 'Envie o print do seu perfil da Uber.');
      const files = {
        selfie: selfie && (await document(selfie, user.id, true)),
        proof: proof && (await document(proof, user.id, false)),
      };
      const { op, consent, ...ficha } = data;
      await db.transaction(async (tx) => {
        const photos = await savePhotos(tx, user.id, files);
        await tx
          .update(drivers)
          .set({ ...ficha, ...photos, status: 'pendente', reviewNote: '', consentAt: new Date() })
          .where(eq(drivers.id, user.id));
        await log({ id: user.id, name: ficha.name }, 'Reenviou o cadastro', ficha.name, '', tx);
      });
      if (selfie) await Promise.all([discard(user.selfie), discard(user.avatar)]);
      if (proof) await discard(user.proof);
      await notify();
      after(() => pushAdmins('Um cadastro corrigido aguarda sua análise.', 'admin'));
      return Response.json({ ok: true });
    }
    const invite = await findInvite(data.code);
    check(invite, 'Convite inválido ou cancelado. Peça um novo a quem convidou você.', 403);
    check(selfie, 'Tire uma selfie atualizada.');
    check(proof, 'Envie o print do seu perfil da Uber.');
    const { op, code, password, consent, ...ficha } = data;
    const id = randomUUID();
    const files = { selfie: await document(selfie, id, true), proof: await document(proof, id, false) };
    const secret = await passwordHash(password);
    const token = newToken();
    await db.transaction(async (tx) => {
      await tx.insert(drivers).values({
        id,
        ...ficha,
        secret,
        consentAt: new Date(),
        invitedBy: invite.id,
        invitedByName: invite.name,
      });
      await tx
        .update(drivers)
        .set(await savePhotos(tx, id, files))
        .where(eq(drivers.id, id));
      await tx
        .insert(sessions)
        .values({ token: digest(token), userId: id, expires: new Date(Date.now() + lifetime * 1000) });
      await log({ id, name: ficha.name }, 'Pediu para entrar', ficha.name, `Convite de ${invite.name}`, tx);
    });
    await notify();
    after(() => pushAdmins('Um novo motorista pediu para entrar.', 'admin'));
    const response = NextResponse.json(localPreview ? { ok: true, token } : { ok: true });
    response.cookies.set(sessionKey, token, cookieOptions(request));
    return response;
  } catch (e) {
    return failure(e);
  }
}
