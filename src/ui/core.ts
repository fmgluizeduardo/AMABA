// Funções comuns das telas: páginas, envio ao servidor, fotos e compartilhamento.
import { createContext, useContext } from 'react';
import { SESSION_LOST, SessionError, sessionHeaders } from './session';
import {
  maxBytes,
  type AccountOptions,
  type Activity,
  type Person,
  type Report,
  type Room,
  type Snapshot,
} from '@/lib/model';
import type { Command } from '@/server/commands';

export type Page =
  | 'inicio'
  | 'conversas'
  | 'mural'
  | 'grupos'
  | 'agenda'
  | 'acoes'
  | 'motoristas'
  | 'configuracoes'
  | 'salvos'
  | 'alarmes'
  | 'relatos'
  | 'admin'
  | 'ajuda';
export type Route = { page: Page; id?: string };
export type Prompt = {
  kind: 'confirm';
  title: string;
  text: string;
  label: string;
  confirm: () => void | Promise<void>;
};
export type Panel =
  | { kind: 'person' | 'group' | 'activity'; id: string }
  | { kind: 'post'; id?: string }
  | { kind: 'newActivity'; type: Activity['kind']; group?: string }
  | { kind: 'report'; type?: Report['kind'] }
  | {
      kind:
        | 'search'
        | 'alerts'
        | 'install'
        | 'menu'
        | 'profile'
        | 'newGroup'
        | 'newChat'
        | 'password'
        | 'alarm'
        | 'invite';
    }
  | { kind: 'image'; url: string }
  | Prompt;
export type MessageBox = { label: string; error?: boolean };
export type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
export type InstallInfo = {
  prompt: InstallEvent | null;
  installed: boolean;
  ios: boolean;
  android: boolean;
};
export type ChangeResult = { id?: string };
export type Alert = (label: string, error?: boolean) => void;
export type ContextValue = {
  signOut: () => void;
  data: Snapshot;
  options: AccountOptions;
  page: Page;
  id?: string;
  panel: Panel | null;
  working: boolean;
  offline: boolean;
  person: (id: string) => Person;
  chats: Room[];
  groups: Room[];
  unread: number;
  go: (page: Page, id?: string) => void;
  open: (panel: Panel | null) => void;
  toast: Alert;
  change: (command: Command, file?: File | null) => Promise<ChangeResult | null>;
  reload: () => Promise<void>;
  typing: { roomId: string; userId: string } | null;
  install: InstallInfo;
};
export const AppContext = createContext<ContextValue | null>(null);
export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error('Comunidade indisponível');
  return value;
}
export const titles: Record<Page, string> = {
  inicio: 'Início',
  conversas: 'Conversas',
  mural: 'Mural de avisos',
  grupos: 'Grupos',
  agenda: 'Agenda',
  acoes: 'Ações',
  motoristas: 'Motoristas',
  configuracoes: 'Configurações',
  salvos: 'Publicações salvas',
  alarmes: 'Alarmes',
  relatos: 'Denúncias e sugestões',
  admin: 'Administração',
  ajuda: 'Ajuda',
};
export function routeFromHash(): Route {
  const [slug, id] = location.hash.replace(/^#\/?/, '').split('/');
  const page = Object.hasOwn(titles, slug) ? (slug as Page) : 'inicio';
  return { page, id: id && /^[\w-]{1,80}$/.test(id) ? id : undefined };
}
export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      cache: 'no-store',
      // A stalled mobile connection must not block every later update.
      signal: AbortSignal.timeout?.(options.method === 'POST' ? 90000 : 25000),
      ...options,
      headers: sessionHeaders(options.headers as Record<string, string> | undefined),
    });
  } catch {
    throw new Error('Sem conexão. Verifique sua internet e tente de novo.');
  }
  const result = await response.json().catch(() => null);
  if (response.status === 401 && path !== '/api/account') {
    window.dispatchEvent(new Event(SESSION_LOST));
    throw new SessionError('Sua sessão terminou. Entre novamente.');
  }
  if (!response.ok || !result)
    throw new Error(
      result?.error ||
        (response.status === 413
          ? 'O arquivo é grande demais.'
          : 'Não foi possível concluir. Tente novamente.'),
    );
  return result as T;
}
export function send(command: Command, file?: File | null) {
  const headers: Record<string, string> = { 'x-motora': '1' };
  let body: FormData | string;
  if (file) {
    body = new FormData();
    body.set('data', JSON.stringify(command));
    body.set('file', file);
  } else {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(command);
  }
  return request<ChangeResult>('/api/action', { method: 'POST', headers, body });
}
/** Envia dados e fotos juntos (cadastro e administração). */
export function sendForm<T>(
  path: string,
  data: unknown,
  files: Record<string, File | null | undefined> = {},
) {
  const body = new FormData();
  body.set('data', JSON.stringify(data));
  for (const [name, file] of Object.entries(files)) if (file) body.set(name, file);
  return request<T>(path, { method: 'POST', headers: { 'x-motora': '1' }, body });
}
export const accountAction = (fields: Record<string, string>) =>
  request<{ ok: boolean; token?: string }>('/api/account', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-motora': '1' },
    body: JSON.stringify(fields),
  });
export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Não foi possível concluir a ação.';
export async function prepareImage(file: File, width = 1600) {
  if (!file.type.startsWith('image/')) throw new Error('Escolha uma foto da sua galeria.');
  if (file.size > 30000000) throw new Error('Escolha uma foto menor que 30 MB.');
  if (file.type === 'image/gif' && file.size < maxBytes) return file;
  const img = new Image();
  const url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const scale = Math.min(1, width / Math.max(img.naturalHeight, img.naturalWidth));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error();
    ctx.fillStyle = '#17181a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const result = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.87));
    if (!result || result.size > maxBytes) throw new Error();
    return new File([result], 'foto.jpg', { type: 'image/jpeg' });
  } catch {
    throw new Error('Não foi possível preparar a foto. Tente JPG, PNG ou WebP.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function share(title: string, hash: string, toast: Alert) {
  const url = `${location.origin}/#${hash}`;
  if (navigator.share && navigator.canShare?.({ title, url })) {
    try {
      await navigator.share({ title, url });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copiado');
  } catch {
    window.prompt('Copie o link para compartilhar:', url);
  }
}
export const otherId = (room: Room, me: string) => room.memberIds.find((id) => id !== me) || '';
export const unseen = (data: Snapshot) => {
  const { me } = data;
  const fresh = (item: { userId: string | null; created: number }) =>
    item.userId !== me.id && item.created > me.lastAlert;
  return (
    data.pending > 0 ||
    data.posts.some((p) => fresh(p) || (p.userId === me.id && p.comments.some(fresh))) ||
    data.activities.some(fresh) ||
    data.alarms.some(fresh) ||
    data.reports.some((r) => (me.role === 'admin' && fresh(r)) || r.notes.some(fresh))
  );
};
export async function copy(text: string, toast: Alert, message = 'Copiado') {
  try {
    await navigator.clipboard.writeText(text);
    toast(message);
  } catch {
    window.prompt('Copie o texto:', text);
  }
}
/** Pede a localização uma única vez, com a permissão da pessoa. */
export const locate = () =>
  new Promise<{ lat: number; lng: number }>((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Localização indisponível neste aparelho.'));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: +coords.latitude.toFixed(6), lng: +coords.longitude.toFixed(6) }),
      () => reject(new Error('Não foi possível obter a localização. Confira as permissões.')),
      { timeout: 10000, enableHighAccuracy: true },
    );
  });
