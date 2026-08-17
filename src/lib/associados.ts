import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { associados, type Associado } from "@/db/schema";

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Busca um associado pelo UUID. Retorna null se o id for inválido ou não existir. */
export async function getAssociadoById(id: string): Promise<Associado | null> {
  if (!UUID_REGEX.test(id)) return null;

  const [row] = await db
    .select()
    .from(associados)
    .where(eq(associados.id, id))
    .limit(1);

  return row ?? null;
}

/**
 * Recuperação de cadastro: exige CPF **e** placa simultaneamente.
 * Nunca permite busca apenas por CPF ou por nome.
 */
export async function findAssociadoByCpfAndPlaca(
  cpf: string,
  placa: string,
): Promise<Associado | null> {
  const [row] = await db
    .select()
    .from(associados)
    .where(and(eq(associados.cpf, cpf), eq(associados.placa, placa)))
    .limit(1);

  return row ?? null;
}
