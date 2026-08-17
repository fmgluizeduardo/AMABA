import Link from "next/link";
import { CadastroForm } from "./CadastroForm";

export const metadata = {
  title: "Cadastro de Associado — AMABA",
};

export default function CadastroPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-lg">
        <Link href="/" className="text-sm font-medium text-emerald-700 hover:underline">
          ← Voltar
        </Link>

        <div className="mt-6 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
              Cadastro de Associado
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Preencha os dados abaixo para se associar à AMABA.
            </p>
          </div>

          <CadastroForm />
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Seus dados são utilizados apenas para fins de associação.
        </p>
      </div>
    </main>
  );
}
