"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FormField } from "@/components/ui/FormField";
import { formatCpf, normalizeCpf } from "@/lib/cpf";
import { normalizePlaca } from "@/lib/placa";

type FieldErrors = Partial<Record<"cpf" | "placa", string>>;

export function RecuperarForm() {
  const router = useRouter();
  const [cpf, setCpf] = useState("");
  const [placa, setPlaca] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function handleCpfChange(value: string) {
    const digits = normalizeCpf(value).slice(0, 11);
    if (digits.length <= 3) setCpf(digits);
    else if (digits.length <= 6) setCpf(`${digits.slice(0, 3)}.${digits.slice(3)}`);
    else if (digits.length <= 9)
      setCpf(`${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`);
    else setCpf(formatCpf(digits));
  }

  function handlePlacaChange(value: string) {
    setPlaca(value.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 7));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setErrors({});
    setFormError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/associados/recuperar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cpf: normalizeCpf(cpf), placa: normalizePlaca(placa) }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        fieldErrors?: Record<string, string[]>;
        id?: string;
      };

      if (!response.ok) {
        if (data.fieldErrors) {
          const mapped: FieldErrors = {};
          for (const [key, messages] of Object.entries(data.fieldErrors)) {
            if ((key === "cpf" || key === "placa") && messages.length > 0) {
              mapped[key] = messages[0];
            }
          }
          setErrors(mapped);
        }
        setFormError(data.error ?? "Não foi possível localizar o cadastro.");
        return;
      }

      if (data.id) {
        router.push(`/associado/${data.id}`);
        return;
      }

      setFormError("Não foi possível abrir a identificação. Tente novamente.");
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
        {submitting ? "Consultando..." : "Acessar minha identificação"}
      </button>
    </form>
  );
}
