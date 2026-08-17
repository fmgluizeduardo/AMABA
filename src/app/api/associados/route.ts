import { NextResponse } from "next/server";
import { db } from "@/db";
import { associados } from "@/db/schema";
import { associadoInputSchema } from "@/lib/validators/associado";
import { isValidTelefone, normalizeTelefone } from "@/lib/telefone";
import { eq, or } from "drizzle-orm";

export const runtime = "nodejs";

type FieldErrors = Record<string, string[]>;

/**
 * POST /api/associados
 * Cria um novo associado após validar dados, CPF e placa únicos.
 */
export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Corpo da requisição inválido." },
      { status: 400 },
    );
  }

  const parsed = associadoInputSchema.safeParse(payload);

  if (!parsed.success) {
    const fieldErrors: FieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "_";
      if (!fieldErrors[key]) fieldErrors[key] = [];
      fieldErrors[key].push(issue.message);
    }
    return NextResponse.json(
      { error: "Dados inválidos.", fieldErrors },
      { status: 400 },
    );
  }

  const data = parsed.data;

  try {
    // Verifica se CPF ou placa já existem
    const existentes = await db
      .select({ cpf: associados.cpf, placa: associados.placa })
      .from(associados)
      .where(or(eq(associados.cpf, data.cpf), eq(associados.placa, data.placa)));

    const fieldErrors: FieldErrors = {};
    for (const row of existentes) {
      if (row.cpf === data.cpf) {
        fieldErrors.cpf = ["Este CPF já está cadastrado."];
      }
      if (row.placa === data.placa) {
        fieldErrors.placa = ["Esta placa já está cadastrada."];
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      return NextResponse.json(
        { error: "Já existe um associado com esses dados.", fieldErrors },
        { status: 409 },
      );
    }

    const [criado] = await db
      .insert(associados)
      .values({
        nome: data.nome,
        cpf: data.cpf,
        veiculo: data.veiculo,
        placa: data.placa,
        telefone: data.telefone ? normalizeTelefone(data.telefone) : null,
      })
      .returning({
        id: associados.id,
        nome: associados.nome,
        cpf: associados.cpf,
        veiculo: associados.veiculo,
        placa: associados.placa,
        createdAt: associados.createdAt,
      });

    return NextResponse.json({ associado: criado }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/associados] erro:", error);
    return NextResponse.json(
      { error: "Erro ao processar o cadastro. Tente novamente." },
      { status: 500 },
    );
  }
}
