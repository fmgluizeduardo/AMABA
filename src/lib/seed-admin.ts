import bcrypt from "bcrypt";
import { db } from "@/db";
import { administradores } from "@/db/schema";
import { eq } from "drizzle-orm";
import { normalizeCpf } from "@/lib/cpf";

export async function seedSuperAdmin() {
  const cpf = "35574737833";
  const normalizedCpf = normalizeCpf(cpf);

  const existing = await db
    .select()
    .from(administradores)
    .where(eq(administradores.cpf, normalizedCpf))
    .limit(1);

  if (existing.length > 0) return; // Já existe; não recriar

  const initialPassword = process.env.ADMIN_INITIAL_PASSWORD;
  if (!initialPassword) {
    console.warn("[seed] ADMIN_INITIAL_PASSWORD não definida — super admin não criado.");
    return;
  }

  const hash = await bcrypt.hash(initialPassword, 12);

  await db.insert(administradores).values({
    nome: "Administrador Principal AMABA",
    cpf: normalizedCpf,
    passwordHash: hash,
    status: "ativo",
    isSuperAdmin: true,
  });

  console.log("[seed] Super administrador criado com sucesso (CPF: 35574737833).");
}
