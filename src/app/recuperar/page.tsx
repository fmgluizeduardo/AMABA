import Link from "next/link";
import { RecuperarForm } from "./RecuperarForm";

export const metadata = {
  title: "Já sou associado — AMABA",
};

export default function RecuperarPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-lg">
        <Link href="/" className="text-sm font-medium text-emerald-700 hover:underline">
          ← Voltar
        </Link>

        <div className="mt-6 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
              Já sou associado
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Informe o CPF e a placa cadastrados para acessar sua identificação digital.
            </p>
          </div>

          <RecuperarForm />

          <p className="mt-6 text-center text-xs text-slate-500">
            Por segurança, é necessário informar CPF <strong>e</strong> placa.
          </p>
        </div>

        <div className="mt-6 text-center text-sm text-slate-600">
          Ainda não é associado?{" "}
          <Link href="/cadastro" className="font-medium text-emerald-700 hover:underline">
            Cadastre-se
          </Link>
        </div>
      </div>
    </main>
  );
}
