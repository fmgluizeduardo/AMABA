// Regras da ficha obrigatória do motorista e liberação da conta aprovada.
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { drivers, media, members, rooms } from '@/db/schema';
import { maxBytes, normalize, periodOptions } from '@/lib/model';
import { document } from './files';
import { newInvite, type Transaction } from './inicio';
import { check } from './security';

const text = (min: number, max: number, message: string) =>
  z.string().trim().min(min, message).max(max, message);
export const emailField = z.string().trim().toLowerCase().email('Informe um e-mail válido.').max(200);
export const passwordField = z
  .string()
  .min(8, 'A senha precisa ter pelo menos 8 caracteres.')
  .max(128, 'A senha é longa demais.');
export const nameField = text(5, 60, 'Informe nome e sobrenome.').refine(
  (value) => /\s/.test(value) && normalize(value) !== 'motora barretos',
  'Informe nome e sobrenome.',
);
/** A ficha é exigida por inteiro, tanto no convite quanto quando o administrador cadastra. */
export const fichaFields = {
  name: nameField,
  email: emailField,
  city: text(2, 60, 'Informe a cidade.'),
  car: text(2, 60, 'Informe a marca e o modelo do veículo.'),
  carYear: z
    .number('Informe o ano do carro.')
    .int()
    .min(1980, 'Confira o ano do carro.')
    .max(new Date().getFullYear() + 1, 'Confira o ano do carro.'),
  carColor: text(3, 30, 'Informe a cor do carro.'),
  plate: z
    .string()
    .transform((value) => value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
    .refine((value) => /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(value), 'Placa inválida. Exemplo: ABC1D23.'),
  platforms: z
    .array(z.string().trim().min(2).max(30))
    .min(1, 'Escolha ao menos uma plataforma.')
    .max(8)
    .transform((list) => [...new Set(list)]),
  periods: z
    .array(z.enum(periodOptions as [string, ...string[]]))
    .min(1, 'Escolha ao menos um período de trabalho.')
    .transform((list) => [...new Set(list)]),
};
export type FichaInput = z.infer<z.ZodObject<typeof fichaFields>>;

export async function readForm<T>(request: Request, schema: z.ZodType<T>) {
  check(
    Number(request.headers.get('content-length') || 0) < maxBytes + 300000,
    'As fotos juntas passaram de 4 MB. Envie imagens menores.',
    413,
  );
  const form = await request.formData();
  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get('data')));
  } catch {
    check(false, 'Dados incompletos.');
  }
  const result = schema.safeParse(raw);
  check(result.success, result.error?.issues[0]?.message || 'Confira os campos.');
  const file = (name: string) => {
    const value = form.get(name);
    return value instanceof File && value.size ? value : null;
  };
  return { data: result.data, selfie: file('selfie'), proof: file('proof') };
}

/** Grava as fotos novas e devolve os campos a atualizar, com os arquivos antigos a descartar. */
export async function savePhotos(
  tx: Transaction,
  ownerId: string,
  files: {
    selfie: Awaited<ReturnType<typeof document>> | null;
    proof: Awaited<ReturnType<typeof document>> | null;
  },
) {
  const { selfie, proof } = files;
  const records = [selfie?.full.record, selfie?.avatar?.record, proof?.full.record].filter((r) => !!r);
  if (records.length) await tx.insert(media).values(records);
  return {
    ...(selfie ? { selfie: selfie.full.url, avatar: selfie.avatar!.url } : {}),
    ...(proof ? { proof: proof.full.url } : {}),
    ...(selfie || proof ? { photosAt: new Date() } : {}),
  };
}
/** Libera a conta: gera o convite pessoal e coloca o motorista no grupo geral. */
export async function activate(tx: Transaction, userId: string) {
  const [user] = await tx.select({ code: drivers.inviteCode }).from(drivers).where(eq(drivers.id, userId));
  if (!user?.code) await tx.update(drivers).set({ inviteCode: newInvite() }).where(eq(drivers.id, userId));
  if ((await tx.select({ id: rooms.id }).from(rooms).where(eq(rooms.id, 'geral'))).length)
    await tx.insert(members).values({ userId, roomId: 'geral' }).onConflictDoNothing();
}
