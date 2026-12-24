// Busca no banco o que cada pessoa pode ver.
import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  activities,
  alarmAcks,
  alarms,
  comments,
  drivers,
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
  missingFields,
  type HistoryPage,
  type LivePart,
  type Message,
  type Room,
  type Snapshot,
} from '@/lib/model';
import { revision } from './live';
import { type Account, check } from './security';

export async function membership(roomId: string, userId: string) {
  const [entry] = await db
    .select()
    .from(members)
    .where(and(eq(members.roomId, roomId), eq(members.userId, userId)));
  check(entry, 'Entre no grupo para acessar a conversa.', 403);
  return entry;
}
const toMessage = (m: typeof messages.$inferSelect): Message => ({ ...m, created: m.created.getTime() });
export async function history(roomId: string, userId: string, before?: number): Promise<HistoryPage> {
  await membership(roomId, userId);
  const list = await db
    .select()
    .from(messages)
    .where(and(eq(messages.roomId, roomId), before ? lt(messages.id, before) : undefined))
    .orderBy(desc(messages.id))
    .limit(61);
  return { items: list.slice(0, 60).reverse().map(toMessage), more: list.length > 60 };
}

async function loadRooms(user: Account): Promise<Room[]> {
  const myRooms = db.select({ id: members.roomId }).from(members).where(eq(members.userId, user.id));
  const publicRooms = db.select({ id: rooms.id }).from(rooms).where(isNull(rooms.pair));
  const pairs = db
    .select({ id: rooms.id })
    .from(rooms)
    .where(and(isNotNull(rooms.pair), inArray(rooms.id, myRooms)));
  const [list, connections, lasts, totals, others] = await Promise.all([
    db
      .select()
      .from(rooms)
      .where(or(isNull(rooms.pair), inArray(rooms.id, myRooms)))
      .orderBy(asc(rooms.created)),
    db
      .select({ room: members.roomId, user: members.userId })
      .from(members)
      .where(or(inArray(members.roomId, publicRooms), inArray(members.roomId, myRooms))),
    db
      .selectDistinctOn([messages.roomId])
      .from(messages)
      .where(inArray(messages.roomId, myRooms))
      .orderBy(messages.roomId, desc(messages.id)),
    db
      .select({ room: messages.roomId, total: count() })
      .from(messages)
      .innerJoin(members, eq(members.roomId, messages.roomId))
      .where(
        and(eq(members.userId, user.id), gt(messages.id, members.readTo), ne(messages.userId, user.id)),
      )
      .groupBy(messages.roomId),
    db
      .select({ room: members.roomId, name: drivers.name, avatar: drivers.avatar })
      .from(members)
      .innerJoin(drivers, eq(drivers.id, members.userId))
      .where(and(inArray(members.roomId, pairs), ne(members.userId, user.id))),
  ]);
  return list.map(({ pair, created, ...r }) => {
    const ids = connections.filter((m) => m.room === r.id).map((m) => m.user);
    const other = pair ? others.find((o) => o.room === r.id) : null;
    const last = lasts.find((m) => m.roomId === r.id);
    return {
      ...r,
      created: created.getTime(),
      direct: !!pair,
      name: pair ? other?.name || 'Motorista removido' : r.name,
      photo: pair ? (other?.avatar ?? null) : r.photo,
      memberIds: ids,
      joined: ids.includes(user.id),
      last: last ? toMessage(last) : null,
      unread: totals.find((t) => t.room === r.id)?.total ?? 0,
    };
  });
}
/** Parte leve: conversas, quem está online e pendências. Vai em toda atualização. */
export async function livePart(user: Account): Promise<LivePart> {
  const now = Date.now();
  if (now - user.lastSeen.getTime() > 30000)
    await db.update(drivers).set({ lastSeen: new Date() }).where(eq(drivers.id, user.id));
  const [list, online, waiting] = await Promise.all([
    loadRooms(user),
    db
      .select({ id: drivers.id })
      .from(drivers)
      .where(
        and(
          gt(drivers.lastSeen, new Date(now - 95000)),
          eq(drivers.status, 'aprovado'),
          eq(drivers.blocked, false),
          ne(drivers.id, 'central'),
        ),
      ),
    user.role === 'admin'
      ? db.select({ total: count() }).from(drivers).where(eq(drivers.status, 'pendente'))
      : [{ total: 0 }],
  ]);
  const { id, name, car, carColor, city, platforms, periods, avatar, role, blocked } = user;
  return {
    now,
    me: {
      ...{ id, name, car, carColor, city, platforms, periods, avatar, role, blocked },
      online: true,
      email: user.email,
      lastAlert: user.lastAlert.getTime(),
      inviteCode: user.inviteCode,
      complete: !missingFields(user).length,
    },
    online: [...new Set([user.id, ...online.map((o) => o.id)])],
    rooms: list,
    pending: waiting[0].total,
  };
}
const group = <T, K>(list: T[], key: (item: T) => K) => {
  const map = new Map<K, T[]>();
  for (const item of list) map.set(key(item), [...(map.get(key(item)) || []), item]);
  return map;
};
/** Dados completos. Só são enviados quando o contador de alterações mudou. */
export async function snapshot(user: Account): Promise<Snapshot> {
  // Ler o contador antes dos dados: se algo mudar no meio, a próxima atualização busca de novo.
  const rev = await revision();
  const latestPosts = db
    .select({ id: posts.id })
    .from(posts)
    .orderBy(desc(posts.pinned), desc(posts.created))
    .limit(60);
  const selectedPosts = or(
    inArray(posts.id, latestPosts),
    inArray(
      posts.id,
      db
        .select({ id: reactions.postId })
        .from(reactions)
        .where(and(eq(reactions.userId, user.id), eq(reactions.kind, 'save'))),
    ),
  );
  const visiblePosts = db.select({ id: posts.id }).from(posts).where(selectedPosts);
  const mineOrAll = user.role === 'admin' ? undefined : eq(reports.userId, user.id);
  const latestReports = db
    .select({ id: reports.id })
    .from(reports)
    .where(mineOrAll)
    .orderBy(desc(reports.id))
    .limit(200);
  const latestAlarms = db.select({ id: alarms.id }).from(alarms).orderBy(desc(alarms.id)).limit(60);
  const recent = gt(activities.start, new Date(Date.now() - 90 * 86400000));
  const [
    live,
    people,
    notes,
    replies,
    likes,
    mine,
    plans,
    going,
    alarmList,
    acks,
    reportList,
    reportThread,
  ] = await Promise.all([
    livePart(user),
    db
      .select({
        id: drivers.id,
        name: drivers.name,
        role: drivers.role,
        car: drivers.car,
        carColor: drivers.carColor,
        city: drivers.city,
        platforms: drivers.platforms,
        periods: drivers.periods,
        avatar: drivers.avatar,
        blocked: drivers.blocked,
      })
      .from(drivers)
      .where(eq(drivers.status, 'aprovado'))
      .orderBy(asc(drivers.created), asc(drivers.id)),
    db.select().from(posts).where(selectedPosts).orderBy(desc(posts.pinned), desc(posts.created)),
    db.select().from(comments).where(inArray(comments.postId, visiblePosts)).orderBy(asc(comments.created)),
    db
      .select({ id: reactions.postId, total: count() })
      .from(reactions)
      .where(and(eq(reactions.kind, 'like'), inArray(reactions.postId, visiblePosts)))
      .groupBy(reactions.postId),
    db.select().from(reactions).where(eq(reactions.userId, user.id)),
    db.select().from(activities).where(recent).orderBy(asc(activities.start)),
    db
      .select({ activityId: participants.activityId, userId: participants.userId })
      .from(participants)
      .innerJoin(activities, eq(activities.id, participants.activityId))
      .where(recent),
    db.select().from(alarms).where(inArray(alarms.id, latestAlarms)).orderBy(desc(alarms.id)),
    db.select().from(alarmAcks).where(inArray(alarmAcks.alarmId, latestAlarms)).orderBy(asc(alarmAcks.id)),
    db.select().from(reports).where(inArray(reports.id, latestReports)).orderBy(desc(reports.id)),
    db
      .select()
      .from(reportNotes)
      .where(inArray(reportNotes.reportId, latestReports))
      .orderBy(asc(reportNotes.id)),
  ]);
  const ackMap = group(acks, (a) => a.alarmId);
  const noteMap = group(reportThread, (n) => n.reportId);
  const replyMap = group(replies, (c) => c.postId);
  const goingMap = group(going, (g) => g.activityId);
  return {
    ...live,
    rev,
    people: people.map((p) => ({ ...p, online: live.online.includes(p.id) })),
    posts: notes.map((p) => ({
      ...p,
      created: p.created.getTime(),
      likes: likes.find((l) => l.id === p.id)?.total || 0,
      saved: mine.some((m) => m.postId === p.id && m.kind === 'save'),
      liked: mine.some((m) => m.postId === p.id && m.kind === 'like'),
      comments: (replyMap.get(p.id) || []).map((c) => ({ ...c, created: c.created.getTime() })),
    })),
    activities: plans.map((a) => ({
      ...a,
      created: a.created.getTime(),
      start: a.start.getTime(),
      going: (goingMap.get(a.id) || []).map((g) => g.userId),
    })),
    alarms: alarmList.map(({ ip, device, ...a }) => ({
      ...a,
      created: a.created.getTime(),
      endedAt: a.endedAt?.getTime() ?? null,
      acks: (ackMap.get(a.id) || []).map(({ alarmId, ...k }) => ({ ...k, created: k.created.getTime() })),
    })),
    reports: reportList.map(({ ip, device, ...r }) => ({
      ...r,
      created: r.created.getTime(),
      happened: r.happened?.getTime() ?? null,
      notes: (noteMap.get(r.id) || []).map(({ reportId, ...n }) => ({
        ...n,
        created: n.created.getTime(),
      })),
    })),
  };
}

export async function setRead(roomId: string, userId: string, id: number) {
  await db
    .update(members)
    .set({ readTo: sql`greatest(${members.readTo},${id}::integer)` })
    .where(
      and(
        eq(members.roomId, roomId),
        eq(members.userId, userId),
        sql`exists(select 1 from ${messages} where ${messages.id}=${id} and ${messages.roomId}=${roomId})`,
      ),
    );
}
