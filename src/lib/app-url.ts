import { headers } from "next/headers";

/**
 * Resolve a URL base pública da aplicação.
 *
 * Ordem de prioridade:
 * 1. NEXT_PUBLIC_APP_URL (domínio definitivo, configurável na Vercel)
 * 2. Cabeçalhos da requisição atual (funciona em localhost e em preview deploys)
 * 3. VERCEL_URL (fallback automático da Vercel)
 * 4. http://localhost:3000
 *
 * Nenhum domínio fica fixo no código.
 */
export async function getBaseUrl(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    const withProtocol = /^https?:\/\//i.test(configured) ? configured : `https://${configured}`;
    return withProtocol.replace(/\/+$/, "");
  }

  try {
    const headerList = await headers();
    const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
    if (host) {
      const isLocal = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?$/i.test(host);
      // Em domínios públicos o QR Code sempre aponta para https.
      const proto = isLocal ? (headerList.get("x-forwarded-proto") ?? "http") : "https";
      return `${proto}://${host}`.replace(/\/+$/, "");
    }
  } catch {
    // headers() indisponível (ex.: contexto estático) — segue para os fallbacks.
  }

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }

  return "http://localhost:3000";
}

/** Monta a URL pública de validação de um associado. */
export async function getValidationUrl(id: string): Promise<string> {
  const base = await getBaseUrl();
  return `${base}/validar/${id}`;
}
