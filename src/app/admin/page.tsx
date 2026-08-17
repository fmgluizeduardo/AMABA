import { redirect } from "next/navigation";
import { isAdminAuthenticated, createSuperAdminIfNotExists } from "@/lib/admin";
import { db } from "@/db";
import { associados } from "@/db/schema";
import { eq, count } from "drizzle-orm";
import { Dashboard } from "./Dashboard";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "AMABA — Painel Administrativo",
};

export default async function AdminPage() {
  await createSuperAdminIfNotExists();
  const auth = await isAdminAuthenticated();

  if (!auth) {
    redirect("/admin/login");
  }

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

  const initialItems = await db.select().from(associados).orderBy(associados.nome);

  return <Dashboard initialStats={stats} initialItems={initialItems} auth={auth} />;
}
