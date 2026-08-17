import { notFound } from "next/navigation";
import { getAssociadoById } from "@/lib/associados";
import { maskCpf } from "@/lib/cpf";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Validação de Associado — AMABA",
  robots: { index: false, follow: false },
};

interface PageProps {
  params: Promise<{ id: string }>;
}

function Campo({ rotulo, valor, mono }: { rotulo: string; valor: string; mono?: boolean }) {
  return (
    <div className="border-t border-slate-200 px-5 py-4">
      <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-500">
        {rotulo}
      </div>
      <div
        className={
          "mt-1 text-lg font-semibold uppercase leading-tight text-slate-950 " +
          (mono ? "font-mono tracking-widest" : "")
        }
      >
        {valor}
      </div>
    </div>
  );
}

export default async function ValidarPage({ params }: PageProps) {
  const { id } = await params;
  const associado = await getAssociadoById(id);

  if (!associado) {
    notFound();
  }

  const isAtivo = (associado.status ?? "ativo") === "ativo";

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-md">
        <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
          {/* Cabeçalho institucional */}
          <div className={isAtivo ? "bg-emerald-700 px-5 py-5 text-center text-white" : "bg-slate-700 px-5 py-5 text-center text-white"}>
            <div className="text-3xl font-bold tracking-tight">AMABA</div>
            <div className="mt-1 text-[11px] font-medium uppercase leading-snug tracking-[0.1em] text-slate-100">
              Associação de Motoristas de Aplicativos de Barretos
            </div>
          </div>

          {/* Selo de validação */}
          {isAtivo ? (
            <div className="flex flex-col items-center gap-2 bg-emerald-50 px-5 py-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-3xl font-bold text-white">
                ✓
              </div>
              <div className="text-xl font-bold uppercase tracking-wide text-emerald-800">
                Associado validado
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-sm font-semibold text-white">
                ✓ Cadastro válido
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 bg-red-50 px-5 py-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-3xl font-bold text-white">
                ✕
              </div>
              <div className="text-xl font-bold uppercase tracking-wide text-red-800">
                Cadastro inativo
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-sm font-semibold text-white">
                ✕ Cadastro inativo
              </div>
              <p className="mt-1 text-sm font-medium text-red-700">
                Este associado não está autorizado para entrada.
              </p>
            </div>
          )}

          {/* Dados */}
          <div>
            <Campo rotulo="Nome" valor={associado.nome} />
            <Campo rotulo="Veículo" valor={associado.veiculo} />
            <Campo rotulo="Placa" valor={associado.placa} mono />
            <Campo rotulo="CPF" valor={maskCpf(associado.cpf)} mono />
          </div>

          <div className="border-t border-slate-200 bg-slate-50 px-5 py-4">
            <div className="text-[11px] uppercase tracking-[0.12em] text-slate-500">
              Registro
            </div>
            <div className="mt-1 break-all font-mono text-xs text-slate-600">{associado.id}</div>
            <div className="mt-2 text-xs text-slate-500">
              Associado desde{" "}
              {new Intl.DateTimeFormat("pt-BR", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
                timeZone: "America/Sao_Paulo",
              }).format(associado.createdAt)}
            </div>
          </div>
        </div>

        <p className="mt-5 text-center text-xs leading-relaxed text-slate-500">
          Consulta oficial da AMABA. O CPF é exibido parcialmente por segurança.
        </p>
      </div>
    </main>
  );
}
