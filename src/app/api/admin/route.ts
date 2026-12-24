// Tudo o que só administradores fazem: aprovar, recusar, cadastrar, editar, suspender, remover e ler registros.
import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import { and, desc, eq, inArray, lt, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { activities, audit, drivers, media, reports, rooms, sessions } from '@/db/schema';
import type { AuditEntry, DriverFile } from '@/lib/model';
import { activate, fichaFields, readForm, savePhotos } from '@/server/ficha';
import { discard, document, mediaId } from '@/server/files';
import { adminCount, readableCode } from '@/server/inicio';
import { notify } from '@/server/live';
import { log } from '@/server/registro';
import { check, failure, passwordHash, requireAdmin, requireApp } from '@/server/security';

const id = z.string().min(1).max(80);
const role = z.enum(['admin', 'moderador', 'motorista']);
const schema = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('create'),
    role,
    consent: z.literal(true, 'Confirme a autorização do motorista.'),
    ...fichaFields,
  }),
  z.object({ op: z.literal('update'), id, role, ...fichaFields }),
  z.object({ op: z.literal('approve'), id }),
  z.object({ op: z.literal('refuse'), id, note: z.string().trim().min(5, 'Explique o motivo.').max(500) }),
  z.object({ op: z.literal('block'), id, on: z.boolean() }),
  z.object({ op: z.literal('password'), id }),
  z.object({ op: z.literal('remove'), id }),
]);
const ms = (date: Date | null) => date?.getTime() ?? null;
function toFile(d: typeof drivers.$inferSelect): DriverFile {
  return {
    id: d.id,
    name: d.name,
    email: d.email || '',
    city: d.city,
    car: d.car,
    carYear: d.carYear,
    carColor: d.carColor,
    plate: d.plate,
    platforms: d.platforms,
    periods: d.periods,
    role: d.role,
    status: d.status,
    blocked: d.blocked,
    avatar: d.avatar,
    selfie: d.selfie,
    proof: d.proof,
    photosAt: ms(d.photosAt),
    consentAt: ms(d.consentAt),
    invitedByName: d.invitedByName,
    reviewNote: d.reviewNote,
    reviewedAt: ms(d.reviewedAt),
    reviewedByName: d.reviewedByName,
    mustChange: d.mustChange,
    created: d.created.getTime(),
    lastSeen: d.lastSeen.getTime(),
  };
}

export const dynamic = 'force-dynamic';
export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const query = request.nextUrl.searchParams;
    const headers = { 'Cache-Control': 'private, no-store' };
    if (query.get('ver') === 'registros') {
      const before = Number(query.get('antes'));
      const limit = Math.min(Number(query.get('limite')) || 80, 5000);
      check(Number.isInteger(before) && before >= 0 && before < 2147483647 && limit > 0);
      const rows = await db
        .select()
        .from(audit)
        .where(before ? lt(audit.id, before) : undefined)
        .orderBy(desc(audit.id))
        .limit(limit);
      return Response.json(
        rows.map((r): AuditEntry => ({ ...r, at: r.at.getTime() })),
        { headers },
      );
    }
    const list = await db.select().from(drivers).where(ne(drivers.id, 'central')).orderBy(drivers.name);
    return Response.json(list.map(toFile), { headers });
  } catch (e) {
    return failure(e);
  }
}

export async function POST(request: NextRequest) {
  try {
    requireApp(request);
    const me = await requireAdmin();
    const { data, selfie, proof } = await readForm(request, schema);
    if (data.op === 'create') {
      check(selfie, 'Inclua a selfie atualizada do motorista.');
      check(proof, 'Inclua o print do perfil da Uber.');
      const { op, consent, ...ficha } = data;
      const newId = randomUUID();
      const files = {
        selfie: await document(selfie, newId, true),
        proof: await document(proof, newId, false),
      };
      const password = readableCode(10);
      const secret = await passwordHash(password);
      const now = new Date();
      await db.transaction(async (tx) => {
        await tx.insert(drivers).values({
          id: newId,
          ...ficha,
          secret,
          status: 'aprovado',
          mustChange: true,
          consentAt: now,
          invitedBy: me.id,
          invitedByName: me.name,
          reviewedAt: now,
          reviewedByName: me.name,
        });
        await tx
          .update(drivers)
          .set(await savePhotos(tx, newId, files))
          .where(eq(drivers.id, newId));
        await activate(tx, newId);
        await log(me, 'Cadastrou motorista', ficha.name, `Nível: ${ficha.role}`, tx);
      });
      await notify();
      return Response.json({ ok: true, id: newId, password });
    }
    const [target] = await db
      .select()
      .from(drivers)
      .where(and(eq(drivers.id, data.id), ne(drivers.id, 'central')));
    check(target, 'Motorista não encontrado.', 404);
    const self = target.id === me.id;
    if (data.op === 'update') {
      check(!self || data.role === me.role, 'Você não pode mudar o seu próprio nível.', 403);
      const files = {
        selfie: selfie && (await document(selfie, target.id, true)),
        proof: proof && (await document(proof, target.id, false)),
      };
      const { op, id: _, ...ficha } = data;
      const before = target as Record<string, unknown>;
      const changed = Object.entries(ficha)
        .filter(([key, value]) => String(before[key] ?? '') !== String(value))
        .map(([key, value]) => `${key}: ${before[key] || 'vazio'} → ${value}`);
      if (selfie) changed.push('nova selfie');
      if (proof) changed.push('novo print da Uber');
      await db.transaction(async (tx) => {
        await keepOneAdmin(tx, target.id, ficha.role === 'admin');
        await tx
          .update(drivers)
          .set({ ...ficha, ...(await savePhotos(tx, target.id, files)) })
          .where(eq(drivers.id, target.id));
        await log(me, 'Alterou cadastro', ficha.name, changed.join('; ') || 'Sem mudanças', tx);
      });
      if (selfie) await Promise.all([discard(target.selfie), discard(target.avatar)]);
      if (proof) await discard(target.proof);
    } else if (data.op === 'approve') {
      check(target.status !== 'aprovado', 'Este motorista já foi aprovado.');
      check(target.selfie && target.proof, 'A ficha está sem selfie ou sem o print da Uber.');
      await db.transaction(async (tx) => {
        await tx
          .update(drivers)
          .set({ status: 'aprovado', reviewNote: '', reviewedAt: new Date(), reviewedByName: me.name })
          .where(eq(drivers.id, target.id));
        await activate(tx, target.id);
        await log(me, 'Aprovou cadastro', target.name, `Convidado por ${target.invitedByName}`, tx);
      });
    } else if (data.op === 'refuse') {
      check(target.status === 'pendente', 'Este cadastro não está em análise.');
      await db.transaction(async (tx) => {
        await tx
          .update(drivers)
          .set({
            status: 'recusado',
            reviewNote: data.note,
            reviewedAt: new Date(),
            reviewedByName: me.name,
          })
          .where(eq(drivers.id, target.id));
        await log(me, 'Recusou cadastro', target.name, data.note, tx);
      });
    } else if (data.op === 'block') {
      check(!self, 'Você não pode suspender a sua própria conta.', 403);
      await db.transaction(async (tx) => {
        await keepOneAdmin(tx, target.id, !data.on && target.role === 'admin');
        await tx.update(drivers).set({ blocked: data.on }).where(eq(drivers.id, target.id));
        if (data.on) await tx.delete(sessions).where(eq(sessions.userId, target.id));
        await log(me, data.on ? 'Suspendeu acesso' : 'Reativou acesso', target.name, '', tx);
      });
    } else if (data.op === 'password') {
      check(!self, 'Para a sua conta, use Configurações → Alterar senha.', 403);
      const password = readableCode(10);
      const secret = await passwordHash(password);
      await db.transaction(async (tx) => {
        await tx.update(drivers).set({ secret, mustChange: true }).where(eq(drivers.id, target.id));
        await tx.delete(sessions).where(eq(sessions.userId, target.id));
        await log(me, 'Gerou senha provisória', target.name, '', tx);
      });
      return Response.json({ ok: true, password });
    } else {
      check(!self, 'Você não pode remover a sua própria conta.', 403);
      await db.transaction(async (tx) => {
        await keepOneAdmin(tx, target.id, false);
        // Grupos e eventos do motorista passam ao administrador; provas de relatos são preservadas.
        const kept = await tx
          .update(rooms)
          .set({ ownerId: me.id })
          .where(and(eq(rooms.ownerId, target.id), sql`${rooms.pair} is null`))
          .returning({ photo: rooms.photo });
        kept.push(
          ...(await tx
            .update(activities)
            .set({ userId: me.id })
            .where(eq(activities.userId, target.id))
            .returning({ photo: activities.photo })),
        );
        const proofs = await tx
          .select({ photo: reports.photo })
          .from(reports)
          .where(eq(reports.userId, target.id));
        const files = [...kept, ...proofs]
          .map((item) => mediaId(item.photo))
          .filter((x): x is string => !!x);
        if (files.length)
          await tx.update(media).set({ ownerId: 'central' }).where(inArray(media.id, files));
        await tx.delete(drivers).where(eq(drivers.id, target.id));
        await log(
          me,
          'Removeu motorista',
          target.name,
          `${target.email || ''} · placa ${target.plate}`,
          tx,
        );
      });
    }
    await notify();
    return Response.json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
/** Impede que a comunidade fique sem nenhum administrador ativo. */
async function keepOneAdmin(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  targetId: string,
  remainsAdmin: boolean,
) {
  if (remainsAdmin) return;
  await tx.execute(sql`select pg_advisory_xact_lock(842621)`);
  const [target] = await tx.select().from(drivers).where(eq(drivers.id, targetId));
  const active = target?.role === 'admin' && target.status === 'aprovado' && !target.blocked;
  check(
    !active || (await adminCount(tx)) > 1,
    'A comunidade precisa de pelo menos um administrador ativo.',
    403,
  );
}
