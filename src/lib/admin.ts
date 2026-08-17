import { cookies } from "next/headers";
import { createHash } from "crypto";
import { db } from "@/db";
import { administradores } from "@/db/schema";
import { eq } from "drizzle-orm";
import { normalizeCpf } from "@/lib/cpf";
import bcrypt from "bcrypt";

const COOKIE_NAME = "amaba_admin_session";

function getSessionHash(passwordHash: string): string {
  return createHash("sha256").update(passwordHash).digest("hex");
}

export async function createAdminSession(adminId: string, passwordHash: string): Promise<void> {
  const sessionValue = getSessionHash(passwordHash);
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, sessionValue + ":" + adminId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24, // 1 dia
  });
}

export async function isAdminAuthenticated(): Promise<{ id: string; isSuperAdmin: boolean } | null> {
  const cookieStore = await cookies();
  const cookie = cookieStore.get(COOKIE_NAME);
  if (!cookie) return null;

  const [sessionValue, adminId] = cookie.value.split(":");
  if (!adminId) return null;

  const admin = await db
    .select()
    .from(administradores)
    .where(eq(administradores.id, adminId))
    .limit(1);

  if (admin.length === 0) return null;
  const row = admin[0];
  if (row.status !== "ativo") return null;

  const expectedValue = getSessionHash(row.passwordHash);
  if (sessionValue !== expectedValue) return null;

  return { id: row.id, isSuperAdmin: row.isSuperAdmin ?? false };
}

export async function clearAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function createSuperAdminIfNotExists(): Promise<void> {
  const normalizedCpf = normalizeCpf("35574737833");
  const existing = await db
    .select()
    .from(administradores)
    .where(eq(administradores.cpf, normalizedCpf))
    .limit(1);

  if (existing.length > 0) return;

  const initialPassword = process.env.ADMIN_INITIAL_PASSWORD;
  if (!initialPassword) {
    console.warn("[seed] ADMIN_INITIAL_PASSWORD não configurada. Super admin não criado.");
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

  console.log("[seed] Super administrador criado.");
}
