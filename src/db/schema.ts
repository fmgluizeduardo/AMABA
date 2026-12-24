// Desenho de todas as tabelas do banco. Mudou aqui? Gere a migração com: npx drizzle-kit generate
import {
  boolean,
  customType,
  index,
  integer,
  pgTable,
  primaryKey,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

const date = (name: string) => timestamp(name, { withTimezone: true }).notNull().defaultNow();
const id = () => text('id').primaryKey();
const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });

export const drivers = pgTable('drivers', {
  id: id(),
  name: text('name').notNull(),
  email: text('email').unique(),
  secret: text('secret'),
  role: text('role', { enum: ['motorista', 'moderador', 'admin'] })
    .notNull()
    .default('motorista'),
  // Situação do cadastro: só quem está "aprovado" entra na comunidade.
  status: text('status', { enum: ['pendente', 'recusado', 'aprovado'] })
    .notNull()
    .default('pendente'),
  avatar: text('avatar'), // miniatura da selfie, visível aos membros
  // Ficha obrigatória do motorista
  city: text('city').notNull().default(''),
  car: text('car').notNull().default(''),
  carYear: integer('car_year'),
  carColor: text('car_color').notNull().default(''),
  plate: text('plate').notNull().default(''),
  platforms: text('platforms').array().notNull().default([]),
  periods: text('periods').array().notNull().default([]),
  selfie: text('selfie'), // arquivo restrito aos administradores
  proof: text('proof'), // print do perfil da Uber, restrito aos administradores
  photosAt: timestamp('photos_at', { withTimezone: true }),
  consentAt: timestamp('consent_at', { withTimezone: true }),
  // Convite e análise
  inviteCode: text('invite_code').unique(),
  invitedBy: text('invited_by'),
  invitedByName: text('invited_by_name').notNull().default(''),
  reviewNote: text('review_note').notNull().default(''),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  reviewedByName: text('reviewed_by_name').notNull().default(''),
  mustChange: boolean('must_change').notNull().default(false), // senha provisória
  blocked: boolean('blocked').notNull().default(false),
  created: date('created'),
  lastSeen: date('last_seen'),
  lastAlert: date('last_alert'),
});
const driverRef = (name = 'user_id') =>
  text(name)
    .notNull()
    .references(() => drivers.id, { onDelete: 'cascade' });
export const sessions = pgTable(
  'sessions',
  {
    token: text('token').primaryKey(),
    userId: driverRef(),
    expires: timestamp('expires', { withTimezone: true }).notNull(),
  },
  (t) => [index('session_user').on(t.userId)],
);

export const subscriptions = pgTable(
  'push_subscriptions',
  {
    id: id(),
    session: text('session')
      .notNull()
      .references(() => sessions.token, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    created: date('created'),
  },
  (t) => [index('push_session').on(t.session)],
);

export const rooms = pgTable(
  'rooms',
  {
    id: id(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    photo: text('photo'),
    ownerId: driverRef('owner_id'),
    pair: text('pair'),
    created: date('created'),
  },
  (t) => [uniqueIndex('unique_pair').on(t.pair)],
);
const roomRef = () =>
  text('room_id')
    .notNull()
    .references(() => rooms.id, { onDelete: 'cascade' });
export const members = pgTable(
  'members',
  {
    roomId: roomRef(),
    userId: driverRef(),
    readTo: integer('read_to').notNull().default(0),
    joined: date('joined'),
  },
  (t) => [primaryKey({ columns: [t.roomId, t.userId] }), index('member_chats').on(t.userId)],
);

export const media = pgTable('media', {
  id: id(),
  ownerId: driverRef('owner_id'),
  roomId: text('room_id').references(() => rooms.id, { onDelete: 'cascade' }),
  restricted: boolean('restricted').notNull().default(false), // só o dono e os administradores
  mime: text('mime').notNull(),
  data: bytea('data').notNull(),
  created: date('created'),
});
export const messages = pgTable(
  'messages',
  {
    id: serial('id').primaryKey(),
    roomId: roomRef(),
    userId: driverRef(),
    body: text('body').notNull().default(''),
    file: text('file'),
    duration: integer('duration').notNull().default(0),
    kind: text('kind', { enum: ['text', 'image', 'audio'] })
      .notNull()
      .default('text'),
    replyTo: integer('reply_to'),
    created: date('created'),
  },
  (t) => [index('room_history').on(t.roomId, t.id)],
);

export const posts = pgTable('posts', {
  id: id(),
  userId: driverRef(),
  title: text('title').notNull().default(''),
  body: text('body').notNull(),
  photo: text('photo'),
  pinned: boolean('pinned').notNull().default(false),
  created: date('created'),
});
const postRef = () =>
  text('post_id')
    .notNull()
    .references(() => posts.id, { onDelete: 'cascade' });
export const comments = pgTable(
  'comments',
  {
    id: id(),
    postId: postRef(),
    userId: driverRef(),
    body: text('body').notNull(),
    created: date('created'),
  },
  (t) => [index('post_threads').on(t.postId)],
);
export const reactions = pgTable(
  'reactions',
  {
    postId: postRef(),
    userId: driverRef(),
    kind: text('kind', { enum: ['like', 'save'] }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.postId, t.userId, t.kind] })],
);

export const activities = pgTable(
  'activities',
  {
    id: id(),
    userId: driverRef(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    kind: text('kind', { enum: ['reuniao', 'evento', 'acao'] }).notNull(),
    place: text('place').notNull(),
    start: timestamp('start', { withTimezone: true }).notNull(),
    link: text('link').notNull().default(''),
    photo: text('photo'),
    roomId: text('room_id').references(() => rooms.id, { onDelete: 'set null' }),
    created: date('created'),
  },
  (t) => [index('calendar_order').on(t.start)],
);
export const participants = pgTable(
  'participants',
  {
    activityId: text('activity_id')
      .notNull()
      .references(() => activities.id, { onDelete: 'cascade' }),
    userId: driverRef(),
  },
  (t) => [primaryKey({ columns: [t.activityId, t.userId] })],
);

// ---------------------------------------------------------------------------
// Alarmes: quem acionou, onde, quando, quem deu ciência e quem encerrou.
// Os nomes são copiados para o registro continuar completo se o membro for removido.
// ---------------------------------------------------------------------------
const keptDriver = (name: string) => text(name).references(() => drivers.id, { onDelete: 'set null' });
export const alarms = pgTable(
  'alarms',
  {
    id: serial('id').primaryKey(),
    place: text('place').notNull(),
    kind: text('kind', { enum: ['multa', 'acidente', 'seguranca', 'via', 'outro'] }).notNull(),
    note: text('note').notNull().default(''),
    lat: real('lat'),
    lng: real('lng'),
    userId: keptDriver('user_id'),
    userName: text('user_name').notNull(),
    created: date('created'),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    endedById: keptDriver('ended_by_id'),
    endedByName: text('ended_by_name').notNull().default(''),
    endReason: text('end_reason', { enum: ['liberado', 'falso'] }),
    ip: text('ip').notNull().default(''),
    device: text('device').notNull().default(''),
  },
  (t) => [index('alarm_time').on(t.created)],
);
export const alarmAcks = pgTable(
  'alarm_acks',
  {
    id: serial('id').primaryKey(),
    alarmId: integer('alarm_id')
      .notNull()
      .references(() => alarms.id, { onDelete: 'cascade' }),
    userId: keptDriver('user_id'),
    userName: text('user_name').notNull(),
    answer: text('answer', { enum: ['saindo', 'ciente'] }).notNull(),
    created: date('created'),
  },
  (t) => [uniqueIndex('one_ack').on(t.alarmId, t.userId)],
);

// Denúncias, sugestões, reclamações e pedidos de correção de cadastro. O id é o protocolo.
export const reports = pgTable(
  'reports',
  {
    id: serial('id').primaryKey(),
    kind: text('kind', { enum: ['denuncia', 'sugestao', 'reclamacao', 'cadastro'] }).notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    place: text('place').notNull().default(''),
    happened: timestamp('happened', { withTimezone: true }),
    involved: text('involved').notNull().default(''),
    lat: real('lat'),
    lng: real('lng'),
    photo: text('photo'),
    status: text('status', { enum: ['recebida', 'analise', 'concluida', 'arquivada'] })
      .notNull()
      .default('recebida'),
    userId: keptDriver('user_id'),
    userName: text('user_name').notNull(),
    ip: text('ip').notNull().default(''),
    device: text('device').notNull().default(''),
    created: date('created'),
  },
  (t) => [index('report_author').on(t.userId)],
);
export const reportNotes = pgTable(
  'report_notes',
  {
    id: serial('id').primaryKey(),
    reportId: integer('report_id')
      .notNull()
      .references(() => reports.id, { onDelete: 'cascade' }),
    userId: keptDriver('user_id'),
    userName: text('user_name').notNull(),
    body: text('body').notNull().default(''),
    status: text('status', { enum: ['recebida', 'analise', 'concluida', 'arquivada'] }),
    created: date('created'),
  },
  (t) => [index('report_thread').on(t.reportId)],
);

// Livro de registros: nada aqui é alterado ou apagado pelo aplicativo.
export const audit = pgTable(
  'audit',
  {
    id: serial('id').primaryKey(),
    at: date('at'),
    actorId: text('actor_id'),
    actorName: text('actor_name').notNull(),
    action: text('action').notNull(),
    target: text('target').notNull().default(''),
    details: text('details').notNull().default(''),
    ip: text('ip').notNull().default(''),
    device: text('device').notNull().default(''),
  },
  (t) => [index('audit_action').on(t.action, t.id)],
);

// Chaves das notificações e contador de alterações, criados pelo próprio aplicativo.
export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
