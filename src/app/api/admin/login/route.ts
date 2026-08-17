import { NextResponse } from "next/server";
import { db } from "@/db";
import { administradores } from "@/db/schema";
import { normalizeCpf } from "@/lib/cpf";
import { createAdminSession, isAdminAuthenticated, clearAdminSession } from "@/lib/admin";
import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let payload: any;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }

  const cpfRaw = payload?.cpf?.toString()?.trim();
  const password = payload?.password?.toString();

  if (!cpfRaw || !password) {
    return NextResponse.json({ error: "CPF e senha são obrigatórios." }, { status: 400 });
  }

  const cpf = normalizeCpf(cpfRaw);

  const rows = await db
    .select()
    .from(administradores)
    .where(eq(administradores.cpf, cpf))
    .limit(1);

  if (rows.length === 0) {
    return NextResponse.json({ error: "Administrador não encontrado." }, { status: 401 });
  }

  const admin = rows[0];
  if (admin.status !== "ativo") {
    return NextResponse.json({ error: "Este administrador está inativo." }, { status: 401 });
  }

  const match = await bcrypt.compare(password, admin.passwordHash);
  if (!match) {
    return NextResponse.json({ error: "CPF ou senha inválidos." }, { status: 401 });
  }

  await createAdminSession(admin.id, admin.passwordHash);
  return NextResponse.json({ success: true }, { status: 200 });
}

export async function DELETE() {
  await clearAdminSession();
  return NextResponse.json({ success: true }, { status: 200 });
}
