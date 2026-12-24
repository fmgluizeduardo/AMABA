// Envia as notificações que chegam com o app fechado.
import { and, eq, gt, inArray, isNotNull, ne, type SQL } from 'drizzle-orm';
import { generateVAPIDKeys, sendNotification } from 'web-push';
import { db } from '@/db';
import { drivers, members, posts, reports, sessions, settings, subscriptions } from '@/db/schema';
import { alarmKinds } from '@/lib/model';
import type { Command } from './commands';

let saved: { publicKey: string; privateKey: string } | null = null;
/** As chaves das notificações são criadas uma única vez pelo aplicativo e ficam no banco. */
async function keys() {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = process.env;
  if (publicKey && privateKey) return { publicKey, privateKey };
  if (saved) return saved;
  const read = async () =>
    (await db.select({ value: settings.value }).from(settings).where(eq(settings.key, 'vapid')))[0]?.value;
  let value = await read();
  if (!value) {
    await db
      .insert(settings)
      .values({ key: 'vapid', value: JSON.stringify(generateVAPIDKeys()) })
      .onConflictDoNothing();
    value = await read();
  }
  saved = JSON.parse(value!) as { publicKey: string; privateKey: string };
  return saved;
}
export const pushKey = async () => (await keys()).publicKey;
/** Contato exigido pelos serviços da Apple e do Google: o endereço do site ou o e-mail do administrador. */
async function contact() {
  const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (process.env.VAPID_SUBJECT) return process.env.VAPID_SUBJECT;
  if (site) return `https://${site}`;
  const [admin] = await db
    .select({ email: drivers.email })
    .from(drivers)
    .where(and(eq(drivers.role, 'admin'), isNotNull(drivers.email)))
    .limit(1);
  return `mailto:${admin?.email}`;
}
type Payload = { body: string; path: string; tag: string; title?: string; alarm?: boolean };
async function deliver(payload: Payload, audience: SQL | undefined, sender?: string) {
  const targets = await db
    .select({ sub: subscriptions })
    .from(subscriptions)
    .innerJoin(sessions, eq(sessions.token, subscriptions.session))
    .innerJoin(drivers, eq(drivers.id, sessions.userId))
    .where(
      and(
        eq(drivers.blocked, false),
        eq(drivers.status, 'aprovado'),
        sender ? ne(sessions.userId, sender) : undefined,
        gt(sessions.expires, new Date()),
        audience,
      ),
    );
  if (!targets.length) return;
  const vapidDetails = { ...(await keys()), subject: await contact() };
  const body = JSON.stringify(payload);
  const send = async ({ sub }: (typeof targets)[number]) => {
    try {
      await sendNotification(
        { endpoint: sub.endpoint, keys: { auth: sub.auth, p256dh: sub.p256dh } },
        body,
        {
          vapidDetails,
          // Alarme atrasado não serve: expira em 10 minutos e pede entrega imediata.
          TTL: payload.alarm ? 600 : 3600,
          urgency: payload.alarm ? 'high' : 'normal',
          timeout: 5500,
        },
      );
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 410 || status === 404)
        await db.delete(subscriptions).where(eq(subscriptions.id, sub.id));
      else console.warn('Entrega de notificação indisponível:', status || 'falha de rede');
    }
  };
  for (let i = 0; i < targets.length; i += 40) await Promise.allSettled(targets.slice(i, i + 40).map(send));
}
export const pushAdmins = (body: string, path: string) =>
  deliver({ body, path, tag: path }, eq(drivers.role, 'admin'));

// Executado depois de gravar. A tela bloqueada nunca mostra o conteúdo das conversas.
export async function pushUpdate(command: Command, sender: string, createdId?: string) {
  let path: string, body: string, tag: string;
  let audience: SQL | undefined;
  if (command.op === 'alarm') {
    if (createdId)
      await deliver(
        {
          title: `ALARME: ${command.place}`,
          body: `${alarmKinds[command.kind]}. Se estiver no local, saia com segurança.`,
          path: `alarmes/${createdId}`,
          tag: `alarme-${createdId}`,
          alarm: true,
        },
        undefined,
        sender,
      );
    return;
  }
  if (command.op === 'report') return pushAdmins('Chegou uma nova denúncia ou sugestão.', 'relatos');
  if (command.op === 'reportNote') {
    const [report] = await db
      .select({ userId: reports.userId })
      .from(reports)
      .where(eq(reports.id, command.id));
    if (!report?.userId) return;
    if (report.userId === sender)
      return pushAdmins('Um relato recebeu nova mensagem.', `relatos/${command.id}`);
    return deliver(
      {
        body: 'Sua denúncia ou sugestão foi respondida.',
        path: `relatos/${command.id}`,
        tag: `relato-${command.id}`,
      },
      eq(sessions.userId, report.userId),
      sender,
    );
  }
  if (command.op === 'message') {
    audience = inArray(
      sessions.userId,
      db.select({ id: members.userId }).from(members).where(eq(members.roomId, command.roomId)),
    );
    path = `conversas/${command.roomId}`;
    tag = `chat-${command.roomId}`;
    body = 'Você recebeu uma nova mensagem.';
  } else if (command.op === 'comment') {
    audience = inArray(
      sessions.userId,
      db.select({ id: posts.userId }).from(posts).where(eq(posts.id, command.id)),
    );
    path = `mural/${command.id}`;
    tag = `post-${command.id}`;
    body = 'Alguém comentou na sua publicação.';
  } else if (command.op === 'post' && !command.id && createdId) {
    path = `mural/${createdId}`;
    tag = 'mural';
    body = 'Há um novo aviso no mural da comunidade.';
  } else if (command.op === 'activity' && createdId) {
    path = `agenda/${createdId}`;
    tag = 'agenda';
    body =
      command.kind === 'acao'
        ? 'Uma nova ação está aberta para participação.'
        : 'Há um novo compromisso na agenda.';
  } else return;
  await deliver({ body, path, tag }, audience, sender);
}
