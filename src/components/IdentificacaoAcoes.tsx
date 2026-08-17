"use client";

import Link from "next/link";
import { useCallback, useState } from "react";

interface Props {
  id: string;
  nome: string;
  validationUrl: string;
  telefone?: string;
}

export function IdentificacaoAcoes({ id, nome, validationUrl, telefone }: Props) {
  const [copiado, setCopiado] = useState(false);

  const whatsAppMsg = `Olá, ${nome}! Aqui está sua identificação digital da AMABA para apresentação na portaria: ${validationUrl}`;

  const handleImprimir = useCallback(() => {
    window.print();
  }, []);

  const handleCompartilhar = useCallback(async () => {
    const dados = {
      title: "Identificação AMABA",
      text: `Identificação AMABA — ${nome}`,
      url: validationUrl,
    };

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share(dados);
        return;
      } catch {
        // Usuário cancelou o compartilhamento — segue para o fallback.
      }
    }

    try {
      await navigator.clipboard.writeText(validationUrl);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
    }
  }, [nome, validationUrl]);

  return (
    <div className="no-print mt-6 flex flex-col gap-3">
      <Link
        href={`/associado/${id}/portaria`}
        className="inline-flex h-14 items-center justify-center rounded-2xl bg-emerald-600 px-6 text-base font-semibold text-white shadow-sm transition active:scale-[0.985]"
      >
        Apresentar na portaria
      </Link>

      <button
        type="button"
        onClick={handleImprimir}
        className="inline-flex h-14 items-center justify-center rounded-2xl border border-slate-300 bg-white px-6 text-base font-semibold text-slate-800 transition active:scale-[0.985]"
      >
        Salvar / Imprimir identificação
      </button>

      {telefone ? (
        <a
          href={`https://wa.me/55${telefone.replace(/\D/g, "")}?text=${encodeURIComponent(whatsAppMsg)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 text-base font-semibold text-white shadow-sm transition active:scale-[0.985]"
        >
          📱 Enviar pelo WhatsApp
        </a>
      ) : null}

      <button
        type="button"
        onClick={handleCompartilhar}
        className="inline-flex h-12 items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 text-sm font-medium text-slate-600 transition active:scale-[0.985]"
      >
        {copiado ? "Link copiado ✓" : "Compartilhar link de validação"}
      </button>

      <div className="mt-2 flex gap-3">
        <Link
          href="/"
          className="inline-flex h-12 flex-1 items-center justify-center rounded-2xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700"
        >
          Voltar
        </Link>
        <Link
          href="/cadastro"
          className="inline-flex h-12 flex-1 items-center justify-center rounded-2xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700"
        >
          Novo cadastro
        </Link>
      </div>
    </div>
  );
}
