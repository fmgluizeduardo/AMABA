import Link from "next/link";

export default function AmabaHome() {
  return (
    <main className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <span className="text-xl font-bold">A</span>
            </div>
            <div>
              <div className="font-semibold text-xl tracking-tight">AMABA</div>
              <div className="text-[10px] text-slate-500 -mt-1">Barretos</div>
            </div>
          </div>

          {/* Acesso administrativo — discreto */}
          <Link
            href="/admin/login"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <span aria-hidden="true">🔒</span>
            Administração
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <div className="mx-auto max-w-4xl px-6 pt-16 pb-20 text-center">
        <div className="mx-auto mb-6 inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1 text-sm text-emerald-700">
          Associação de Motoristas de Aplicativos
        </div>

        <h1 className="text-balance text-5xl font-semibold tracking-tighter text-slate-950 sm:text-6xl">
          AMABA
        </h1>
        <p className="mt-3 text-2xl font-medium text-emerald-700 tracking-tight">
          Associação de Motoristas de Aplicativos de Barretos
        </p>

        <p className="mx-auto mt-6 max-w-lg text-lg text-slate-600">
          Cadastre-se como associado e receba sua identificação digital com QR Code
          válido para uso imediato.
        </p>

        <div className="mx-auto mt-10 flex max-w-sm flex-col gap-3">
          <Link
            href="/cadastro"
            className="inline-flex h-14 items-center justify-center rounded-2xl bg-emerald-600 px-10 text-lg font-semibold text-white shadow-sm transition active:scale-[0.985]"
          >
            Cadastrar associado
          </Link>
          <Link
            href="/recuperar"
            className="inline-flex h-14 items-center justify-center rounded-2xl border border-slate-300 bg-white px-10 text-lg font-semibold text-slate-800 transition active:scale-[0.985]"
          >
            Já sou associado
          </Link>
        </div>

        <p className="mt-5 text-sm text-slate-500">
          Leva menos de 2 minutos • Funciona 100% no celular
        </p>
      </div>

      {/* Features */}
      <div className="border-t border-slate-200 bg-white py-12">
        <div className="mx-auto max-w-4xl px-6">
          <div className="grid gap-8 text-center sm:grid-cols-3">
            <div>
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100">
                📋
              </div>
              <div className="font-semibold text-slate-900">Cadastro simples</div>
              <p className="mt-1.5 text-sm text-slate-600">
                Preencha seus dados básicos e finalize em poucos passos.
              </p>
            </div>
            <div>
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100">
                📱
              </div>
              <div className="font-semibold text-slate-900">Identidade digital</div>
              <p className="mt-1.5 text-sm text-slate-600">
                Receba seu cartão de associado com QR Code válido.
              </p>
            </div>
            <div>
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100">
                🔍
              </div>
              <div className="font-semibold text-slate-900">Consulta rápida</div>
              <p className="mt-1.5 text-sm text-slate-600">
                Acesse seus dados a qualquer momento usando CPF ou código.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="py-8 text-center text-sm text-slate-500">
        AMABA © {new Date().getFullYear()} — Barretos, SP
      </footer>
    </main>
  );
}
