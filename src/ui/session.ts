// Confere a entrada da pessoa sem recarregar a página.
import { useEffect, useState } from 'react';
import type { Gate, Snapshot } from '@/lib/model';

// A sessão normal fica em um cookie HttpOnly. O token abaixo só existe na prévia local, quando o
// navegador recusa o cookie por estar dentro de outra página. Na Vercel ele nunca é usado.
const KEY = 'motora-sessao-teste';
export const SESSION_LOST = 'motora:sessao-encerrada';
export class SessionError extends Error {}
let token: string | null = null;
const files = new Map<string, Promise<string>>();

export const usingToken = () => !!token;
export function storedToken() {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}
export function setSessionToken(value: string | null) {
  if (value !== token) {
    for (const file of files.values()) void file.then((url) => URL.revokeObjectURL(url)).catch(() => {});
    files.clear();
  }
  token = value;
  try {
    if (value) sessionStorage.setItem(KEY, value);
    else sessionStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the session stays in memory until the tab is closed.
  }
}
export const sessionHeaders = (headers: Record<string, string> = {}): Record<string, string> =>
  token ? { ...headers, 'x-motora-session': token } : headers;

export type Entry = { data: Snapshot | null; gate: Gate | null };
/** Confere em que situação a pessoa está antes de mostrar a comunidade. Nunca recarrega a página. */
export async function openSession(issued?: string): Promise<Entry> {
  const read = (path: string) => fetch(path, { cache: 'no-store', headers: sessionHeaders() });
  if (issued) setSessionToken(null);
  let response = await read('/api/account');
  if (response.status === 401 && issued) {
    setSessionToken(issued);
    response = await read('/api/account');
  }
  if (response.status === 401) {
    setSessionToken(null);
    throw new SessionError(
      'Seu navegador não manteve a sessão. Abra o site direto no Chrome ou no Safari e tente de novo.',
    );
  }
  const state = response.ok && (await response.json());
  if (state && state.state !== 'aprovado') return { data: null, gate: state };
  const community = state && (await read('/api/community'));
  if (!community || !community.ok) throw new Error('Sem conexão com o servidor. Tente novamente.');
  return { data: await community.json(), gate: null };
}

function download(url: string) {
  let file = files.get(url);
  if (!file) {
    file = fetch(url, { headers: sessionHeaders() }).then(async (response) => {
      if (!response.ok) throw new Error('Arquivo indisponível');
      return URL.createObjectURL(await response.blob());
    });
    file.catch(() => files.delete(url));
    files.set(url, file);
  }
  return file;
}
/** <img> and <audio> cannot send headers, so protected files are downloaded first in token mode. */
export function useMediaUrl(url?: string | null) {
  const protectedUrl = url?.startsWith('/api/media/') && usingToken() ? url : null;
  const [loaded, setLoaded] = useState<{ source: string; local: string } | null>(null);
  useEffect(() => {
    if (!protectedUrl) return;
    let active = true;
    download(protectedUrl)
      .then((local) => {
        if (active) setLoaded({ source: protectedUrl, local });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [protectedUrl]);
  if (!protectedUrl) return url || undefined;
  return loaded?.source === protectedUrl ? loaded.local : undefined;
}
