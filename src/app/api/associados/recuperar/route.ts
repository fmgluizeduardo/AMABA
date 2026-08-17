import { NextResponse } from "next/server";
import { findAssociadoByCpfAndPlaca } from "@/lib/associados";
import { recuperarInputSchema } from "@/lib/validators/associado";

export const runtime = "nodejs";

type FieldErrors = Record<string, string[]>;

/**
 * POST /api/associados/recuperar
 * Localiza um associado exigindo CPF + PLACA simultaneamente.
 * Retorna apenas o UUID — nenhum dado pessoal é devolvido aqui.
 */
export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }

  const parsed = recuperarInputSchema.safeParse(payload);

  if (!parsed.success) {
    const fieldErrors: FieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "_";
      if (!fieldErrors[key]) fieldErrors[key] = [];
      fieldErrors[key].push(issue.message);
    }
    return NextResponse.json({ error: "Dados inválidos.", fieldErrors }, { status: 400 });
  }

  try {
    const associado = await findAssociadoByCpfAndPlaca(parsed.data.cpf, parsed.data.placa);

    if (!associado) {
      return NextResponse.json(
        {
          error:
            "Cadastro não encontrado. Verifique o CPF e a placa informados e tente novamente.",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({ id: associado.id }, { status: 200 });
  } catch (error) {
    console.error("[POST /api/associados/recuperar] erro:", error);
    return NextResponse.json(
      { error: "Erro ao consultar o cadastro. Tente novamente." },
      { status: 500 },
    );
  }
}
