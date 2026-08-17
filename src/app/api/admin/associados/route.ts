import { NextResponse } from "next/server";
import { db } from "@/db";
import { associados } from "@/db/schema";
import { isAdminAuthenticated } from "@/lib/admin";
import { associadoInputSchema } from "@/lib/validators/associado";
import { normalizeCpf } from "@/lib/cpf";
import { normalizePlaca } from "@/lib/placa";
import { or, like, and, not, eq, count } from "drizzle-orm";

export const runtime = "nodejs";

type FieldErrors = Record<string, string[]>;

/**
 * GET /api/admin/associados
 * Retorna os indicadores e a lista de associados (filtrada por busca opcional).
 */
export async function GET(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() ?? "";

  try {
    // Busca contadores gerais
    const [totalRes] = await db.select({ value: count() }).from(associados);
    const [ativoRes] = await db
      .select({ value: count() })
      .from(associados)
      .where(eq(associados.status, "ativo"));
    const [inativoRes] = await db
      .select({ value: count() })
      .from(associados)
      .where(eq(associados.status, "inativo"));

    const stats = {
      total: totalRes?.value ?? 0,
      ativo: ativoRes?.value ?? 0,
      inativo: inativoRes?.value ?? 0,
    };

    // Filtra a lista com base na query
    let queryConditions = [];
    if (q) {
      // Condição de nome parcial (case-insensitive)
      queryConditions.push(like(associados.nome, `%${q}%`));

      const cpfDigits = normalizeCpf(q);
      if (cpfDigits) {
        queryConditions.push(like(associados.cpf, `%${cpfDigits}%`));
      }

      const cleanPlaca = normalizePlaca(q);
      if (cleanPlaca) {
        queryConditions.push(like(associados.placa, `%${cleanPlaca}%`));
      }
    }

    const items = await db
      .select()
      .from(associados)
      .where(queryConditions.length > 0 ? or(...queryConditions) : undefined)
      .orderBy(associados.nome);

    return NextResponse.json({ stats, items });
  } catch (error) {
    console.error("[GET /api/admin/associados] erro:", error);
    return NextResponse.json({ error: "Erro ao listar associados." }, { status: 500 });
  }
}

/**
 * POST /api/admin/associados
 * Permite ao administrador cadastrar um associado manualmente.
 */
export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }

  const parsed = associadoInputSchema.safeParse(payload);

  if (!parsed.success) {
    const fieldErrors: FieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "_";
      if (!fieldErrors[key]) fieldErrors[key] = [];
      fieldErrors[key].push(issue.message);
    }
    return NextResponse.json({ error: "Dados inválidos.", fieldErrors }, { status: 400 });
  }

  const data = parsed.data;

  try {
    const existentes = await db
      .select({ id: associados.id, cpf: associados.cpf, placa: associados.placa })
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
        telefone: data.telefone ?? null,
        status: "ativo",
      })
      .returning({ id: associados.id });

    return NextResponse.json({ success: true, id: criado.id }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/associados] erro:", error);
    return NextResponse.json({ error: "Erro interno ao cadastrar." }, { status: 500 });
  }
}

/**
 * PUT /api/admin/associados
 * Permite ao administrador editar um associado (incluindo status).
 */
export async function PUT(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  let payload: any;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }

  const id = payload?.id;
  if (!id) {
    return NextResponse.json({ error: "ID do associado é obrigatório." }, { status: 400 });
  }

  const parsed = associadoInputSchema.safeParse(payload);

  if (!parsed.success) {
    const fieldErrors: FieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "_";
      if (!fieldErrors[key]) fieldErrors[key] = [];
      fieldErrors[key].push(issue.message);
    }
    return NextResponse.json({ error: "Dados inválidos.", fieldErrors }, { status: 400 });
  }

  const data = parsed.data;
  const status = payload.status === "inativo" ? "inativo" : "ativo";

  try {
    // Verifica se CPF ou placa já pertencem a OUTRO associado
    const existentes = await db
      .select({ id: associados.id, cpf: associados.cpf, placa: associados.placa })
      .from(associados)
      .where(
        and(
          not(eq(associados.id, id)),
          or(eq(associados.cpf, data.cpf), eq(associados.placa, data.placa)),
        ),
      );

    const fieldErrors: FieldErrors = {};
    for (const row of existentes) {
      if (row.cpf === data.cpf) {
        fieldErrors.cpf = ["Este CPF já está cadastrado em outro associado."];
      }
      if (row.placa === data.placa) {
        fieldErrors.placa = ["Esta placa já está cadastrada em outro associado."];
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      return NextResponse.json(
        { error: "Dados já cadastrados em outro associado.", fieldErrors },
        { status: 409 },
      );
    }

    const updated = await db
      .update(associados)
      .set({
        nome: data.nome,
        cpf: data.cpf,
        veiculo: data.veiculo,
        placa: data.placa,
        status,
      })
      .where(eq(associados.id, id));

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("[PUT /api/admin/associados] erro:", error);
    return NextResponse.json({ error: "Erro interno ao atualizar." }, { status: 500 });
  }
}
