import { notFound } from "next/navigation";
import { QrCode } from "@/components/QrCode";
import { IdentificacaoAcoes } from "@/components/IdentificacaoAcoes";
import { getAssociadoById } from "@/lib/associados";
import { getValidationUrl } from "@/lib/app-url";
import { maskCpf } from "@/lib/cpf";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Minha identificação — AMABA",
  robots: { index: false, follow: false },
};

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ novo?: string }>;
}

function Linha({ rotulo, valor, mono }: { rotulo: string; valor: string; mono?: boolean }) {
  return (
    <div className="border-t border-slate-200 px-5 py-3.5">
      <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-500">
        {rotulo}
      </div>
      <div
        className={
          "mt-0.5 text-lg font-semibold uppercase leading-tight text-slate-950 " +
          (mono ? "font-mono tracking-widest" : "")
        }
      >
        {valor}
      </div>
    </div>
  );
}

export default async function AssociadoPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { novo } = await searchParams;
  const associado = await getAssociadoById(id);

  if (!associado) {
    notFound();
  }

  const isAtivo = (associado.status ?? "ativo") === "ativo";
  const validationUrl = await getValidationUrl(associado.id);

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-md">
        {novo === "1" ? (
          <div className="no-print mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-center">
            <div className="text-lg font-bold text-emerald-800">
              Cadastro realizado com sucesso!
            </div>
            <p className="mt-1 text-sm text-emerald-700">
              Guarde esta página ou imprima sua identificação.
            </p>
          </div>
        ) : null}

        {/* Credencial digital */}
        <div className="print-area overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
          <div className={isAtivo ? "bg-emerald-700 px-5 py-5 text-center text-white" : "bg-slate-700 px-5 py-5 text-center text-white"}>
            <div className="text-3xl font-bold tracking-tight">AMABA</div>
            <div className="mt-1 text-[11px] font-medium uppercase leading-snug tracking-[0.1em] text-emerald-100">
              Associação de Motoristas de Aplicativos de Barretos
            </div>
            <div className="mt-3 inline-block rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]">
              Identificação do associado
            </div>
          </div>

          {/* QR Code real */}
          <div className="flex flex-col items-center gap-3 px-5 py-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-3">
              <QrCode value={validationUrl} size={224} />
            </div>
            <p className="max-w-[16rem] text-center text-xs leading-relaxed text-slate-500">
              Aponte a câmera para o QR Code para validar este cadastro.
            </p>
            {isAtivo ? (
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-sm font-semibold text-white">
                ✓ Cadastro válido
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-sm font-semibold text-white">
                ✕ Cadastro inativo
              </div>
            )}
          </div>

          {/* Dados */}
          <div>
            <Linha rotulo="Nome" valor={associado.nome} />
            <Linha rotulo="Veículo" valor={associado.veiculo} />
            <Linha rotulo="Placa" valor={associado.placa} mono />
            <Linha rotulo="CPF" valor={maskCpf(associado.cpf)} mono />
            <Linha rotulo="Status do cadastro" valor={isAtivo ? "Ativo" : "Inativo"} />
          </div>

          <div className="border-t border-slate-200 bg-slate-50 px-5 py-4">
            <div className="text-[11px] uppercase tracking-[0.12em] text-slate-500">
              Número do cadastro
            </div>
            <div className="mt-1 break-all font-mono text-xs text-slate-600">{associado.id}</div>
          </div>
        </div>

        <IdentificacaoAcoes id={associado.id} nome={associado.nome} validationUrl={validationUrl} telefone={associado.telefone ?? undefined} />
      </div>
    </main>
  );
}
