import Link from "next/link";

export default function AssociadoNotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
        <div className="bg-slate-800 px-5 py-5 text-center text-white">
          <div className="text-3xl font-bold tracking-tight">AMABA</div>
          <div className="mt-1 text-[11px] font-medium uppercase leading-snug tracking-[0.1em] text-slate-300">
            Associação de Motoristas de Aplicativos de Barretos
          </div>
        </div>

        <div className="flex flex-col items-center px-6 py-10 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-3xl text-red-600">
            ✕
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-950">Cadastro não encontrado</h1>
          <p className="mt-3 text-slate-600">
            Não localizamos uma identificação para este endereço.
          </p>

          <div className="mt-8 flex w-full flex-col gap-3">
            <Link
              href="/recuperar"
              className="inline-flex h-12 items-center justify-center rounded-2xl bg-emerald-600 px-6 text-sm font-semibold text-white"
            >
              Recuperar meu cadastro
            </Link>
            <Link
              href="/"
              className="inline-flex h-12 items-center justify-center rounded-2xl border border-slate-300 px-6 text-sm font-medium text-slate-700"
            >
              Voltar ao início
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
