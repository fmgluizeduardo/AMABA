// Tipos, textos e listas usados nas telas e no servidor: plataformas, períodos, tipos de alarme e de relato.
import type {
  activities,
  alarmAcks,
  alarms,
  audit,
  comments,
  drivers,
  messages,
  posts,
  reportNotes,
  reports,
  rooms,
} from '@/db/schema';

type Timed<T> = Omit<T, 'created'> & { created: number };
type DriverRow = typeof drivers.$inferSelect;
export type Role = DriverRow['role'];
export type Status = DriverRow['status'];
/** O que os membros enxergam uns dos outros. Placa, e-mail, selfie original e print não entram aqui. */
export type Person = Pick<
  DriverRow,
  'id' | 'name' | 'car' | 'carColor' | 'city' | 'platforms' | 'periods' | 'avatar' | 'role' | 'blocked'
> & { online: boolean };
export type Viewer = Person & {
  email: string | null;
  lastAlert: number;
  inviteCode: string | null;
  complete: boolean;
};
export type Message = Timed<typeof messages.$inferSelect>;
export type Room = Omit<Timed<typeof rooms.$inferSelect>, 'pair'> & {
  direct: boolean;
  joined: boolean;
  memberIds: string[];
  unread: number;
  last: Message | null;
};
export type PostComment = Timed<typeof comments.$inferSelect>;
export type Post = Timed<typeof posts.$inferSelect> & {
  liked: boolean;
  saved: boolean;
  likes: number;
  comments: PostComment[];
};
export type Activity = Omit<Timed<typeof activities.$inferSelect>, 'start'> & {
  start: number;
  going: string[];
};
export type AlarmAck = Omit<Timed<typeof alarmAcks.$inferSelect>, 'alarmId'>;
export type Alarm = Omit<Timed<typeof alarms.$inferSelect>, 'endedAt' | 'ip' | 'device'> & {
  endedAt: number | null;
  acks: AlarmAck[];
};
export type ReportNote = Omit<Timed<typeof reportNotes.$inferSelect>, 'reportId'>;
export type Report = Omit<Timed<typeof reports.$inferSelect>, 'happened' | 'ip' | 'device'> & {
  happened: number | null;
  notes: ReportNote[];
};
/** Parte leve, enviada em toda atualização. */
export type LivePart = { now: number; me: Viewer; online: string[]; rooms: Room[]; pending: number };
export type Snapshot = LivePart & {
  rev: string;
  people: Person[];
  posts: Post[];
  activities: Activity[];
  alarms: Alarm[];
  reports: Report[];
};
export type Ficha = {
  name: string;
  email: string;
  city: string;
  car: string;
  carYear: number | null;
  carColor: string;
  plate: string;
  platforms: string[];
  periods: string[];
};
/** Tela mostrada a quem entrou com senha mas ainda não pode acessar a comunidade. */
export type Gate = { state: 'pendente' | 'recusado' | 'senha'; name: string; note: string; ficha: Ficha };
/** Ficha completa: somente administradores recebem. */
export type DriverFile = Ficha & {
  id: string;
  role: Role;
  status: Status;
  blocked: boolean;
  avatar: string | null;
  selfie: string | null;
  proof: string | null;
  photosAt: number | null;
  consentAt: number | null;
  invitedByName: string;
  reviewNote: string;
  reviewedAt: number | null;
  reviewedByName: string;
  mustChange: boolean;
  created: number;
  lastSeen: number;
};
export type AuditEntry = Omit<typeof audit.$inferSelect, 'at'> & { at: number };
export type AccountOptions = {
  setup: boolean;
  setupReady: boolean;
  pushKey?: string;
  invite: { code: string; name: string } | null;
};
export type HistoryPage = { items: Message[]; more: boolean };

export const platformOptions = ['Uber', '99', 'inDrive', 'Maxim'];
export const periodOptions = [
  'Madrugada (0h às 6h)',
  'Manhã (6h às 12h)',
  'Tarde (12h às 18h)',
  'Noite (18h às 0h)',
  'Fins de semana',
];
export const missingFields = (f: Omit<Ficha, 'name' | 'email'> & { selfie?: unknown; proof?: unknown }) =>
  [
    !f.city && 'cidade',
    !f.car && 'veículo',
    !f.carYear && 'ano do carro',
    !f.carColor && 'cor',
    !f.plate && 'placa',
    !f.platforms.length && 'plataformas',
    !f.periods.length && 'períodos',
    !f.selfie && 'selfie',
    !f.proof && 'print da Uber',
  ].filter((x): x is string => !!x);

export const alarmPlace = 'Curva do Aeroporto';
export const alarmMinutes = 30;
export const alarmKinds: Record<Alarm['kind'], string> = {
  multa: 'Risco de multa',
  acidente: 'Acidente',
  seguranca: 'Assalto ou suspeito',
  via: 'Via bloqueada',
  outro: 'Outro risco',
};
export const alarmActive = (alarm: Pick<Alarm, 'created' | 'endedAt'>, now: number) =>
  !alarm.endedAt && now - alarm.created < alarmMinutes * 60000;
export const reportKinds: Record<Report['kind'], string> = {
  denuncia: 'Denúncia',
  sugestao: 'Sugestão',
  reclamacao: 'Reclamação',
  cadastro: 'Correção de cadastro',
};
export const reportStatus: Record<Report['status'], string> = {
  recebida: 'Recebida',
  analise: 'Em análise',
  concluida: 'Concluída',
  arquivada: 'Arquivada',
};
export const protocol = (id: number) => `MB-${`${id}`.padStart(5, '0')}`;
export const roles: Record<Role, string> = {
  motorista: 'Motorista',
  moderador: 'Moderador',
  admin: 'Administrador',
};
export const activityNames: Record<Activity['kind'], string> = {
  reuniao: 'Reunião',
  evento: 'Evento',
  acao: 'Ação',
};
export const moderator = (person: { role: Role }) => person.role !== 'motorista';
export const first = (name: string) => name.trim().split(/\s+/)[0];
export const photo = (name: string) => `/img/${name}.webp`;
export const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
export const pad = (n: number) => `${n}`.padStart(2, '0');
export const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  });
export const day = (ms: number) => new Date(ms - 10800000).toISOString().slice(0, 10);
export const datePt = (ms: number, withYear = false) =>
  new Date(ms).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: withYear ? 'numeric' : undefined,
    timeZone: 'America/Sao_Paulo',
  });
export const stamp = (ms: number) =>
  new Date(ms).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'America/Sao_Paulo',
  });
export function since(ms: number, now: number) {
  const mins = Math.floor((now - ms) / 60000);
  if (mins < 1) return 'Agora';
  if (mins < 60) return `Há ${mins} min`;
  if (mins < 1440) return `Há ${Math.floor(mins / 60)} h`;
  if (mins < 2880) return 'Ontem';
  return datePt(ms);
}
export const messageTime = (ms: number, now: number) =>
  day(ms) === day(now) ? clock(ms) : day(now - 86400000) === day(ms) ? 'Ontem' : datePt(ms);
export const duration = (seconds: number) => `${Math.floor(seconds / 60)}:${pad(Math.floor(seconds % 60))}`;
export const maxBytes = 3900000;
