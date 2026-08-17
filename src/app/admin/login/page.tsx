import { redirect } from "next/navigation";
import { isAdminAuthenticated, createSuperAdminIfNotExists } from "@/lib/admin";
import { LoginForm } from "./LoginForm";

export const metadata = {
  title: "Acesso Administrativo — AMABA",
};

export default async function AdminLoginPage() {
  await createSuperAdminIfNotExists();

  const auth = await isAdminAuthenticated();

  if (auth) {
    redirect("/admin");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
            <span className="text-2xl font-bold">A</span>
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            AMABA — Administração
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Área de controle e validação de associados
          </p>
        </div>

        <div className="mt-8 rounded-3xl bg-white p-8 shadow-sm ring-1 ring-slate-100">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
