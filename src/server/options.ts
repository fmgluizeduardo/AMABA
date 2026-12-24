// Configurações do servidor: sessão, cookie e código do primeiro acesso.
import type { NextRequest } from 'next/server';

// Banco no próprio computador (desenvolvimento ou prévia). Nunca é verdadeiro na Vercel com o Neon.
const databaseHost = (() => {
  try {
    return new URL(process.env.DATABASE_URL || '').hostname;
  } catch {
    return '';
  }
})();
export const localPreview =
  !process.env.VERCEL && ['localhost', '127.0.0.1', '[::1]'].includes(databaseHost);
/** Código do primeiro acesso. Na Vercel precisa ser criado por você na variável ADMIN_CODE. */
export const setupCode = () =>
  process.env.ADMIN_CODE?.trim() || (localPreview ? 'MOTORA-LOCAL' : undefined);
export const sessionHeader = 'x-motora-session';
export const sessionKey = 'motora_sessao';
export const lifetime = 60 * 60 * 24 * 30;
export function cookieOptions(request: NextRequest) {
  const secure =
    request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
  // "none" + partitioned só é necessário na prévia incorporada; em produção o cookie é restrito ao site.
  const embedded = secure && localPreview;
  return {
    path: '/',
    httpOnly: true,
    sameSite: embedded ? ('none' as const) : ('lax' as const),
    secure,
    partitioned: embedded,
    maxAge: lifetime,
  };
}
