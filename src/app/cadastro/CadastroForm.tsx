"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FormField } from "@/components/ui/FormField";
import { formatCpf, normalizeCpf } from "@/lib/cpf";
import { normalizePlaca } from "@/lib/placa";
import { normalizeTelefone, isValidTelefone } from "@/lib/telefone";

type FieldErrors = Partial<Record<"nome" | "cpf" | "veiculo" | "placa" | "telefone", string>>;

export function CadastroForm() {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [veiculo, setVeiculo] = useState("");
  const [placa, setPlaca] = useState("");
  const [telefone, setTelefone] = useState("");

  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function handleCpfChange(value: string) {
    const digits = normalizeCpf(value).slice(0, 11);
    // Aplica máscara progressiva
    if (digits.length <= 3) {
      setCpf(digits);
    } else if (digits.length <= 6) {
      setCpf(`${digits.slice(0, 3)}.${digits.slice(3)}`);
    } else if (digits.length <= 9) {
      setCpf(`${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`);
    } else {
      setCpf(formatCpf(digits));
    }
  }

  function handlePlacaChange(value: string) {
    // Mantém maiúsculas e limita a 7 caracteres alfanuméricos
    const cleaned = value.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 7);
    setPlaca(cleaned);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setErrors({});
    setFormError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/associados", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: nome.trim(),
          cpf: normalizeCpf(cpf),
          veiculo: veiculo.trim(),
          placa: normalizePlaca(placa),
          telefone: normalizeTelefone(telefone) || null,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        fieldErrors?: Record<string, string[]>;
        associado?: { id: string };
      };

      if (!response.ok) {
        if (data.fieldErrors) {
          const mapped: FieldErrors = {};
          for (const [key, messages] of Object.entries(data.fieldErrors)) {
            if (
              (key === "nome" || key === "cpf" || key === "veiculo" || key === "placa" || key === "telefone") &&
              messages.length > 0
            ) {
              mapped[key] = messages[0];
            }
          }
          setErrors(mapped);
        }
        setFormError(data.error ?? "Não foi possível concluir o cadastro.");
        return;
      }

      if (data.associado?.id) {
        router.push(`/associado/${data.associado.id}?novo=1`);
        return;
      }

      setFormError("Cadastro realizado, mas não foi possível abrir a confirmação.");
    } catch (error) {
      console.error(error);
      setFormError("Erro de conexão. Verifique sua internet e tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      <FormField
        label="Nome completo"
        name="nome"
        type="text"
        autoComplete="name"
        placeholder="Digite seu nome completo"
        value={nome}
        onChange={(e) => setNome(e.target.value)}
        error={errors.nome}
        required
      />

      <FormField
        label="CPF"
        name="cpf"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="000.000.000-00"
        value={cpf}
        onChange={(e) => handleCpfChange(e.target.value)}
        error={errors.cpf}
        required
      />

      <FormField
        label="Veículo"
        name="veiculo"
        type="text"
        autoComplete="off"
        placeholder="Ex.: Chevrolet Tracker"
        value={veiculo}
        onChange={(e) => setVeiculo(e.target.value)}
        error={errors.veiculo}
        required
      />

      <FormField
        label="Placa"
        name="placa"
        type="text"
        autoComplete="off"
        placeholder="ABC1D23"
        value={placa}
        onChange={(e) => handlePlacaChange(e.target.value)}
        error={errors.placa}
        maxLength={7}
        required
      />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="telefone" className="text-sm font-medium text-slate-800">
          Telefone / WhatsApp
        </label>
        <input
          id="telefone"
          type="tel"
          inputMode="tel"
          placeholder="(17) 99999-9999"
          value={telefone}
          onChange={(e) => setTelefone(e.target.value)}
          className="h-14 w-full rounded-2xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/40"
        />
        <p className="text-xs text-slate-500">Utilizaremos este número apenas para facilitar o envio da sua identificação digital.</p>
        {errors.telefone ? <p className="text-sm text-red-600">{errors.telefone}</p> : null}
      </div>

      {formError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {formError}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className="mt-2 inline-flex h-14 items-center justify-center rounded-2xl bg-emerald-600 px-6 text-base font-semibold text-white shadow-sm transition active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-70"
      >
        {submitting ? "Enviando..." : "Finalizar cadastro"}
      </button>
    </form>
  );
}
