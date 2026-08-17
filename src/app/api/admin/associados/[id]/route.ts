import { NextResponse } from "next/server";
import { db } from "@/db";
import { associados } from "@/db/schema";
import { isAdminAuthenticated } from "@/lib/admin";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";

/**
 * DELETE /api/admin/associados/[id]
 * Exclui permanentemente um associado (ação administrativa explícita).
 */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { id } = await params;

  try {
    const res = await db.delete(associados).where(eq(associados.id, id));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /api/admin/associados/[id]] erro:", error);
    return NextResponse.json({ error: "Erro interno ao excluir." }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/associados/[id]
 * Permite alterar rapidamente o status (ativo/inativo).
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { id } = await params;

  try {
    const payload = await request.json();
    const status = payload?.status === "inativo" ? "inativo" : "ativo";

    await db.update(associados).set({ status }).where(eq(associados.id, id));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[PATCH /api/admin/associados/[id]] erro:", error);
    return NextResponse.json({ error: "Erro interno ao alterar status." }, { status: 500 });
  }
}
