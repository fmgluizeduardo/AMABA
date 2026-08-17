"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { normalizeCpf } from "@/lib/cpf";

export function LoginForm() {
  const router = useRouter();
  const [cpf, setCpf] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function handleCpfChange(value: string) {
    const digits = normalizeCpf(value).slice(0, 11);
    if (digits.length <= 3) setCpf(digits);
    else if (digits.length <= 6) setCpf(`${digits.slice(0, 3)}.${digits.slice(3)}`);
    else if (digits.length <= 9) setCpf(`${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`);
    else {
      const d = digits;
      setCpf(`${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cpf, password }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data.error ?? "CPF ou senha inválidos.");
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setError("Erro de conexão.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="cpf" className="text-sm font-medium text-slate-800">CPF</label>
        <input
          id="cpf"
          type="text"
          inputMode="numeric"
          placeholder="355.747.378-33"
          value={cpf}
          onChange={(e) => handleCpfChange(e.target.value)}
          required
          className="h-14 w-full rounded-2xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/40"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="text-sm font-medium text-slate-800">Senha</label>
        <input
          id="password"
          type="password"
          placeholder="Digite sua senha"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          className="h-14 w-full rounded-2xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/40"
        />
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 font-medium">
          {error}
        </div>
      ) : null}
      {/* Debug: se estiver travado, verifique se o cookie está ativo */}
      <div className="text-[11px] text-slate-400 text-center">Se não entrar, tente atualizar a página ou limpar cookies.</div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex h-14 items-center justify-center rounded-2xl bg-emerald-600 px-6 text-base font-semibold text-white shadow-sm transition active:scale-[0.985] disabled:opacity-70"
      >
        {submitting ? "Entrando..." : "Entrar"}
      </button>
    </form>
  );
}
