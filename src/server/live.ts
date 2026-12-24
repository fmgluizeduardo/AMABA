// Avisa todos os aparelhos conectados quando algo muda.
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { settings } from '@/db/schema';

type Signal = { source: string; audience: string[] | null; typing?: { roomId: string; userId: string } };
type Listener = (update: Signal) => void;
const shared = globalThis as typeof globalThis & { __mbEvents?: ReturnType<typeof makeHub> };
function makeHub() {
  return {
    id: randomUUID(),
    listeners: new Set<Listener>(),
    client: null as Client | null,
    idle: null as ReturnType<typeof setTimeout> | null,
  };
}
const hub = (shared.__mbEvents ??= makeHub());
const broadcast = (event: Signal) => {
  for (const listener of hub.listeners) listener(event);
};

// A single dedicated LISTEN connection serves all SSE streams on this instance.
// Never reserve a transaction pool connection for LISTEN (Neon / PgBouncer).
async function connect() {
  if (hub.client || !hub.listeners.size) return;
  // Neon's direct host is the pooled host without the "-pooler" suffix.
  const connectionString =
    process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL?.replace('-pooler.', '.');
  const client = new Client({ connectionString, connectionTimeoutMillis: 8000, keepAlive: true });
  hub.client = client;
  const reset = () => {
    if (hub.client !== client) return;
    hub.client = null;
    void client.end().catch(() => {});
    if (hub.listeners.size) setTimeout(connect, 4000).unref();
  };
  client.on('error', reset);
  client.on('end', reset);
  client.on('notification', (notification) => {
    if (notification.channel !== 'motora_events' || !notification.payload) return;
    try {
      const event = JSON.parse(notification.payload) as Signal;
      if (event.source !== hub.id) broadcast(event);
    } catch {
      /* Ignore unrelated database notifications. */
    }
  });
  try {
    await client.connect();
    await drizzle(client).execute(sql`listen motora_events`);
  } catch {
    reset();
  }
}
export function subscribe(listener: Listener) {
  if (hub.idle) clearTimeout(hub.idle);
  hub.listeners.add(listener);
  void connect();
  return () => {
    hub.listeners.delete(listener);
    if (!hub.listeners.size)
      hub.idle = setTimeout(() => {
        const client = hub.client;
        hub.client = null;
        if (client) void client.end().catch(() => {});
      }, 7000);
  };
}
const revisionKey = 'revisao';
export async function revision() {
  const [row] = await db
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, revisionKey));
  return row?.value ?? '0';
}
/**
 * Avisa os aparelhos conectados que algo mudou. Mensagens de chat usam onlyChat: elas viajam na parte
 * leve da atualização, então os demais dados não precisam ser baixados outra vez.
 */
export async function notify(
  audience: string[] | null = null,
  { typing, onlyChat = false }: { typing?: Signal['typing']; onlyChat?: boolean } = {},
) {
  if (!typing && !onlyChat)
    await db
      .insert(settings)
      .values({ key: revisionKey, value: '1' })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value: sql`(${settings.value}::bigint + 1)::text` },
      });
  const signal: Signal = { source: hub.id, audience, typing };
  broadcast(signal);
  // O sinal não carrega mensagens, arquivos nem dados pessoais.
  try {
    await db.execute(sql`select pg_notify('motora_events',${JSON.stringify(signal)})`);
  } catch {
    /* A atualização periódica recupera o que já foi gravado. */
  }
}
