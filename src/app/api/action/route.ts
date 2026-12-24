// Ações dos motoristas: alarmes, relatos, mensagens, mural, grupos, agenda e convite.
import { after } from 'next/server';
import { pushUpdate } from '@/server/push';
import { randomUUID } from 'node:crypto';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  activities,
  alarmAcks,
  alarms,
  comments,
  drivers,
  media,
  members,
  messages,
  participants,
  posts,
  reactions,
  reportNotes,
  reports,
  rooms,
} from '@/db/schema';
import {
  alarmKinds,
  alarmMinutes,
  maxBytes,
  moderator,
  normalize,
  protocol,
  reportKinds,
  reportStatus,
} from '@/lib/model';
import { commands, type Command } from '@/server/commands';
import { membership, setRead } from '@/server/data';
import { prepare, discard } from '@/server/files';
import { notify } from '@/server/live';
import { newInvite, pairKey } from '@/server/inicio';
import { log, origin } from '@/server/registro';
import { type Account, check, failure, requireAccount, requireApp } from '@/server/security';

const missing = 'Este item não está mais disponível.';
const denied = 'Seu nível de acesso não permite esta ação.';
async function findRoom(id: string) {
  const [room] = await db.select().from(rooms).where(eq(rooms.id, id));
  check(room, missing, 404);
  return room;
}
async function nameOf(id: string) {
  const [user] = await db.select({ name: drivers.name }).from(drivers).where(eq(drivers.id, id));
  return user?.name || 'Motorista removido';
}
async function change(me: Account, data: Command, file: File | null) {
  const userId = me.id;
  const staff = moderator(me);
  const finish = async (id?: string, audience: string[] | null = null, onlyChat = false) => {
    await notify(audience, { onlyChat });
    return { id };
  };
  switch (data.op) {
    case 'alerts': {
      await db.update(drivers).set({ lastAlert: new Date() }).where(eq(drivers.id, userId));
      return {};
    }
    case 'newInvite': {
      const code = newInvite();
      await db.update(drivers).set({ inviteCode: code }).where(eq(drivers.id, userId));
      await log(me, 'Renovou o próprio convite');
      return finish(code);
    }
    case 'alarm': {
      const from = await origin();
      const place = data.place.replace(/\s+/g, ' ');
      const id = await db.transaction(async (tx) => {
        // Um alarme por local de cada vez: evita sirenes repetidas quando várias pessoas acionam juntas.
        await tx.execute(sql`select pg_advisory_xact_lock(842622)`);
        const active = await tx
          .select({ id: alarms.id, place: alarms.place, created: alarms.created, endedAt: alarms.endedAt })
          .from(alarms)
          .where(
            and(isNull(alarms.endedAt), gt(alarms.created, new Date(Date.now() - alarmMinutes * 60000))),
          );
        check(
          !active.some((a) => normalize(a.place) === normalize(place)),
          'Já existe um alarme ativo neste local. Todos já foram avisados.',
          409,
        );
        const [alarm] = await tx
          .insert(alarms)
          .values({
            place,
            kind: data.kind,
            note: data.note,
            lat: data.lat,
            lng: data.lng,
            userId,
            userName: me.name,
            ...from,
          })
          .returning({ id: alarms.id });
        await log(
          me,
          'Acionou alarme',
          place,
          [
            `Alarme nº ${alarm.id}`,
            alarmKinds[data.kind],
            data.note,
            data.lat !== undefined && `GPS ${data.lat}, ${data.lng}`,
          ]
            .filter(Boolean)
            .join(' · '),
          tx,
        );
        return alarm.id;
      });
      return finish(String(id));
    }
    case 'alarmAck': {
      const [alarm] = await db.select().from(alarms).where(eq(alarms.id, data.id));
      check(alarm, missing, 404);
      const added = await db
        .insert(alarmAcks)
        .values({ alarmId: alarm.id, userId, userName: me.name, answer: data.answer })
        .onConflictDoNothing()
        .returning({ id: alarmAcks.id });
      if (added.length)
        await log(
          me,
          'Deu ciência de alarme',
          alarm.place,
          `Alarme nº ${alarm.id} · ${data.answer === 'saindo' ? 'Saindo do local' : 'Não estava no local'}`,
        );
      return finish();
    }
    case 'alarmEnd': {
      const [alarm] = await db.select().from(alarms).where(eq(alarms.id, data.id));
      check(alarm, missing, 404);
      check(data.reason !== 'falso' || alarm.userId === userId || staff, denied, 403);
      const ended = await db
        .update(alarms)
        .set({ endedAt: new Date(), endedById: userId, endedByName: me.name, endReason: data.reason })
        .where(and(eq(alarms.id, alarm.id), isNull(alarms.endedAt)))
        .returning({ id: alarms.id });
      if (ended.length)
        await log(
          me,
          'Encerrou alarme',
          alarm.place,
          `Alarme nº ${alarm.id} · ${data.reason === 'falso' ? 'Alarme falso' : 'Local liberado'}`,
        );
      return finish();
    }
    case 'report': {
      const photo = file && (await prepare(file, userId, { restricted: true }));
      const from = await origin();
      const id = await db.transaction(async (tx) => {
        if (photo) await tx.insert(media).values(photo.record);
        const [report] = await tx
          .insert(reports)
          .values({
            kind: data.kind,
            title: data.title,
            body: data.body,
            place: data.place,
            involved: data.involved,
            happened: data.happened ? new Date(data.happened) : null,
            lat: data.lat,
            lng: data.lng,
            photo: photo?.url,
            userId,
            userName: me.name,
            ...from,
          })
          .returning({ id: reports.id });
        await log(
          me,
          'Registrou relato',
          protocol(report.id),
          `${reportKinds[data.kind]}: ${data.title}`,
          tx,
        );
        return report.id;
      });
      return finish(String(id));
    }
    case 'reportNote': {
      const admin = me.role === 'admin';
      const [report] = await db.select().from(reports).where(eq(reports.id, data.id));
      check(report && (admin || report.userId === userId), missing, 404);
      check(admin || !data.status, denied, 403);
      const status = data.status && data.status !== report.status ? data.status : undefined;
      check(data.body || status, 'Escreva uma resposta ou altere a situação.');
      await db.transaction(async (tx) => {
        await tx
          .insert(reportNotes)
          .values({ reportId: report.id, userId, userName: me.name, body: data.body, status });
        if (status) await tx.update(reports).set({ status }).where(eq(reports.id, report.id));
        await log(
          me,
          status ? 'Atualizou relato' : 'Respondeu relato',
          protocol(report.id),
          [status && `Situação: ${reportStatus[status]}`, data.body].filter(Boolean).join(' · '),
          tx,
        );
      });
      return finish(String(report.id));
    }
    case 'group': {
      const id = randomUUID();
      const cover = file && (await prepare(file, userId));
      await db.transaction(async (tx) => {
        if (cover) await tx.insert(media).values(cover.record);
        await tx.insert(rooms).values({
          id,
          name: data.name,
          description: data.description,
          photo: cover?.url,
          ownerId: userId,
        });
        await tx.insert(members).values({ userId, roomId: id });
      });
      return finish(id);
    }
    case 'removeGroup': {
      const room = await findRoom(data.id);
      check(!room.pair && data.id !== 'geral' && (staff || room.ownerId === userId), denied, 403);
      await db.delete(rooms).where(eq(rooms.id, data.id));
      await log(me, 'Excluiu grupo', room.name);
      await discard(room.photo);
      return finish();
    }
    case 'join': {
      const room = await findRoom(data.id);
      check(!room.pair, denied, 403);
      if (data.on) await db.insert(members).values({ roomId: data.id, userId }).onConflictDoNothing();
      else {
        check(data.id !== 'geral', 'O grupo geral é compartilhado por todos os motoristas.');
        await db.delete(members).where(and(eq(members.roomId, data.id), eq(members.userId, userId)));
      }
      return finish(data.id);
    }
    case 'direct': {
      const [other] = await db
        .select({ blocked: drivers.blocked, status: drivers.status })
        .from(drivers)
        .where(eq(drivers.id, data.id));
      check(
        other &&
          !other.blocked &&
          other.status === 'aprovado' &&
          data.id !== userId &&
          data.id !== 'central',
        'Motorista indisponível.',
      );
      const pair = pairKey(userId, data.id);
      const id = await db.transaction(async (tx) => {
        const [room] = await tx
          .insert(rooms)
          .values({ id: randomUUID(), pair, name: '', ownerId: userId })
          .onConflictDoUpdate({ target: rooms.pair, set: { pair } })
          .returning({ id: rooms.id });
        await tx
          .insert(members)
          .values([userId, data.id].map((id) => ({ userId: id, roomId: room.id })))
          .onConflictDoNothing();
        return room.id;
      });
      return finish(id, [userId, data.id]);
    }
    case 'typing':
    case 'message': {
      const room = await findRoom(data.roomId);
      await membership(room.id, userId);
      const audience = room.pair?.split(':') || null;
      if (data.op === 'typing') {
        await notify(audience, { typing: { roomId: room.id, userId } });
        return {};
      }
      check(data.body || file, 'Digite uma mensagem ou anexe um arquivo.');
      if (data.replyTo) {
        const [original] = await db
          .select({ id: messages.id })
          .from(messages)
          .where(and(eq(messages.id, data.replyTo), eq(messages.roomId, room.id)));
        check(original, 'A mensagem original foi apagada.');
      }
      const asset = file && (await prepare(file, userId, { roomId: room.id }));
      await db.transaction(async (tx) => {
        if (asset) await tx.insert(media).values(asset.record);
        const [msg] = await tx
          .insert(messages)
          .values({
            roomId: room.id,
            userId,
            body: data.body,
            kind: asset ? (asset.audio ? 'audio' : 'image') : 'text',
            file: asset?.url,
            duration: data.duration,
            replyTo: data.replyTo,
          })
          .returning({ id: messages.id });
        await tx
          .update(members)
          .set({ readTo: msg.id })
          .where(and(eq(members.roomId, room.id), eq(members.userId, userId)));
      });
      return finish(room.id, audience, true);
    }
    case 'read': {
      await setRead(data.roomId, userId, data.id);
      return {};
    }
    case 'removeMessage': {
      const [msg] = await db.select().from(messages).where(eq(messages.id, data.id));
      check(msg, missing, 404);
      const room = await findRoom(msg.roomId);
      await membership(room.id, userId);
      check(msg.userId === userId || (!room.pair && (staff || room.ownerId === userId)), denied, 403);
      await db.delete(messages).where(eq(messages.id, msg.id));
      if (msg.userId !== userId)
        await log(
          me,
          'Apagou mensagem de outro membro',
          room.name,
          `Autor: ${await nameOf(msg.userId)} · ${msg.body}`,
        );
      await discard(msg.file);
      return finish(room.id, room.pair?.split(':') || null, true);
    }
    case 'post': {
      check(!data.pinned || staff, denied, 403);
      check(!data.official || me.role === 'admin', denied, 403);
      const [old] = data.id ? await db.select().from(posts).where(eq(posts.id, data.id)) : [];
      if (data.id)
        check(old?.userId === userId || (me.role === 'admin' && old?.userId === 'central'), denied, 403);
      const photo = file && (await prepare(file, userId));
      const fields = {
        title: data.title,
        body: data.body,
        pinned: staff ? (data.pinned ?? false) : old?.pinned,
        photo: photo?.url ?? old?.photo,
      };
      const id = old?.id || randomUUID();
      await db.transaction(async (tx) => {
        if (photo) await tx.insert(media).values(photo.record);
        if (old) await tx.update(posts).set(fields).where(eq(posts.id, id));
        else await tx.insert(posts).values({ id, userId: data.official ? 'central' : userId, ...fields });
      });
      if (photo) await discard(old?.photo);
      return finish(id);
    }
    case 'pin': {
      check(staff, denied, 403);
      await db.update(posts).set({ pinned: data.on }).where(eq(posts.id, data.id));
      return finish();
    }
    case 'react': {
      if (data.on)
        await db
          .insert(reactions)
          .values({ postId: data.id, userId, kind: data.kind })
          .onConflictDoNothing();
      else
        await db
          .delete(reactions)
          .where(
            and(eq(reactions.postId, data.id), eq(reactions.userId, userId), eq(reactions.kind, data.kind)),
          );
      return finish(undefined, data.kind === 'save' ? [userId] : null);
    }
    case 'comment': {
      await db.insert(comments).values({ id: randomUUID(), postId: data.id, userId, body: data.body });
      return finish();
    }
    case 'removePost': {
      const [post] = await db.select().from(posts).where(eq(posts.id, data.id));
      check(post, missing, 404);
      check(staff || post.userId === userId, denied, 403);
      await db.delete(posts).where(eq(posts.id, post.id));
      if (post.userId !== userId)
        await log(
          me,
          'Excluiu publicação de outro membro',
          post.title,
          `Autor: ${await nameOf(post.userId)} · ${post.body}`,
        );
      await discard(post.photo);
      return finish();
    }
    case 'removeComment': {
      const [item] = await db.select().from(comments).where(eq(comments.id, data.id));
      check(item, missing, 404);
      check(staff || item.userId === userId, denied, 403);
      await db.delete(comments).where(eq(comments.id, item.id));
      return finish();
    }
    case 'activity': {
      check(
        data.start > Date.now() && data.start < 4102444800000,
        'Selecione uma data e um horário futuros.',
      );
      if (data.roomId) {
        const [group] = await db
          .select({ id: rooms.id })
          .from(rooms)
          .where(and(eq(rooms.id, data.roomId), isNull(rooms.pair)));
        check(group, missing, 404);
        await membership(group.id, userId);
      }
      const id = randomUUID();
      const image = file && (await prepare(file, userId));
      await db.transaction(async (tx) => {
        if (image) await tx.insert(media).values(image.record);
        await tx.insert(activities).values({
          id,
          userId,
          kind: data.kind,
          roomId: data.roomId,
          title: data.title,
          description: data.description,
          photo: image?.url,
          link: data.link,
          place: data.place,
          start: new Date(data.start),
        });
        await tx.insert(participants).values({ activityId: id, userId });
      });
      return finish(id);
    }
    case 'participate': {
      if (data.on) {
        const [entry] = await db
          .select({ start: activities.start })
          .from(activities)
          .where(eq(activities.id, data.id));
        check(entry && entry.start.getTime() > Date.now(), 'As confirmações foram encerradas.');
        await db.insert(participants).values({ activityId: data.id, userId }).onConflictDoNothing();
      } else
        await db
          .delete(participants)
          .where(and(eq(participants.activityId, data.id), eq(participants.userId, userId)));
      return finish();
    }
    case 'removeActivity': {
      const [entry] = await db.select().from(activities).where(eq(activities.id, data.id));
      check(entry, missing, 404);
      check(staff || entry.userId === userId, denied, 403);
      await db.delete(activities).where(eq(activities.id, data.id));
      await log(me, 'Excluiu compromisso', entry.title);
      await discard(entry.photo);
      return finish();
    }
  }
}

export async function POST(request: Request) {
  try {
    requireApp(request);
    const account = await requireAccount();
    check(
      Number(request.headers.get('content-length') || 0) < maxBytes + 50000,
      'Arquivo muito grande.',
      413,
    );
    let file: File | null = null;
    let raw: unknown;
    if (request.headers.get('content-type')?.includes('multipart/form-data')) {
      const form = await request.formData();
      const blob = form.get('file');
      if (blob instanceof File) file = blob;
      raw = JSON.parse(String(form.get('data')));
    } else raw = await request.json();
    const result = commands.safeParse(raw);
    check(
      result.success,
      'Confira os campos: títulos têm de 3 a 96 letras, relatos pelo menos 10, e links começam com https://.',
    );
    const response = await change(account, result.data, file);
    if (
      ['message', 'activity', 'post', 'comment', 'alarm', 'report', 'reportNote'].includes(result.data.op)
    ) {
      const id = 'id' in response && typeof response.id === 'string' ? response.id : undefined;
      after(async () => {
        await pushUpdate(result.data, account.id, id);
      });
    }
    return Response.json(response);
  } catch (e) {
    return failure(e);
  }
}
