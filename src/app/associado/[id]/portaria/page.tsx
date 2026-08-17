import Link from "next/link";
import { notFound } from "next/navigation";
import { QrCode } from "@/components/QrCode";
import { getAssociadoById } from "@/lib/associados";
import { getValidationUrl } from "@/lib/app-url";
import { maskCpf } from "@/lib/cpf";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Apresentação na portaria — AMABA",
  robots: { index: false, follow: false },
};

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function PortariaPage({ params }: PageProps) {
  const { id } = await params;
  const associado = await getAssociadoById(id);

  if (!associado) {
    notFound();
  }

  const isAtivo = (associado.status ?? "ativo") === "ativo";
  const validationUrl = await getValidationUrl(associado.id);

  return (
    <main className="flex min-h-screen flex-col bg-slate-950 px-4 py-6 text-white">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        {/* Cabeçalho de alto contraste */}
        <div className="text-center">
          <div className="text-4xl font-extrabold tracking-tight">AMABA</div>
          <div className="mt-1 text-[11px] font-medium uppercase leading-snug tracking-[0.14em] text-emerald-300">
            Associação de Motoristas de Aplicativos de Barretos
          </div>
        </div>

        {/* QR Code grande em fundo branco para leitura fácil */}
        <div className="mt-6 flex justify-center">
          <div className="rounded-3xl bg-white p-4 shadow-lg">
            <QrCode value={validationUrl} size={280} />
          </div>
        </div>

        <div className="mt-5 flex justify-center">
          {isAtivo ? (
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-5 py-2 text-lg font-bold uppercase tracking-wide text-slate-950">
              ✓ Cadastro válido
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-full bg-red-500 px-5 py-2 text-lg font-bold uppercase tracking-wide text-slate-950">
              ✕ Cadastro inativo
            </div>
          )}
        </div>

        {/* Dados em alto contraste */}
        <div className="mt-6 space-y-4 rounded-3xl bg-slate-900 p-5 ring-1 ring-slate-800">
          <div>
            <div className="text-[11px] uppercase tracking-[0.14em] text-slate-400">Nome</div>
            <div className="mt-0.5 text-2xl font-bold uppercase leading-tight">
              {associado.nome}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-[0.14em] text-slate-400">Veículo</div>
            <div className="mt-0.5 text-xl font-semibold uppercase">{associado.veiculo}</div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-[11px] uppercase tracking-[0.14em] text-slate-400">Placa</div>
              <div className="mt-0.5 font-mono text-2xl font-bold tracking-widest">
                {associado.placa}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-[0.14em] text-slate-400">CPF</div>
              <div className="mt-0.5 font-mono text-lg font-semibold">
                {maskCpf(associado.cpf)}
              </div>
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-[0.14em] text-slate-400">Status</div>
            <div className={`mt-0.5 text-lg font-bold ${isAtivo ? "text-emerald-400" : "text-red-400"}`}>
              {isAtivo ? "Ativo" : "Inativo (Acesso não autorizado)"}
            </div>
          </div>
        </div>

        <div className="mt-auto pt-6">
          <Link
            href={`/associado/${associado.id}`}
            className="inline-flex h-14 w-full items-center justify-center rounded-2xl border border-slate-700 bg-slate-900 px-6 text-base font-semibold text-slate-100"
          >
            Voltar
          </Link>
        </div>
      </div>
    </main>
  );
}
