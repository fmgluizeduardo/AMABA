"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { formatCpf, maskCpf, normalizeCpf } from "@/lib/cpf";
import { normalizePlaca } from "@/lib/placa";
import { normalizeTelefone } from "@/lib/telefone";
import type { Associado } from "@/db/schema";
import type { Administrador } from "@/db/schema";

interface DashboardProps {
  initialStats: {
    total: number;
    ativo: number;
    inativo: number;
  };
  initialItems: Associado[] | any[];
}

export function Dashboard({ initialStats, initialItems, auth }: DashboardProps & { auth?: { id: string; isSuperAdmin: boolean } }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Estados locais sincronizados
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<Associado[]>(initialItems);
  const [stats, setStats] = useState(initialStats);

  // Modais
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState<Associado | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Estados de formulário (manual add/edit)
  const [formNome, setNome] = useState("");
  const [formCpf, setCpf] = useState("");
  const [formVeiculo, setVeiculo] = useState("");
  const [formPlaca, setPlaca] = useState("");
  const [formStatus, setStatus] = useState<"ativo" | "inativo">("ativo");

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Executa busca na API de forma dinâmica
  async function fetchUpdatedList(query: string = "") {
    try {
      const res = await fetch(`/api/admin/associados?q=${encodeURIComponent(query)}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items);
        setStats(data.stats);
      }
    } catch (err) {
      console.error("Erro ao atualizar listagem:", err);
    }
  }

  function handleSearchChange(val: string) {
    setSearch(val);
    fetchUpdatedList(val);
  }

  // Logout
  async function handleLogout() {
    if (confirm("Deseja realmente sair do painel administrativo?")) {
      await fetch("/api/admin/login", { method: "DELETE" });
      router.push("/");
      router.refresh();
    }
  }

  // Abre modal de criação
  function openAddModal() {
    setNome("");
    setCpf("");
    setVeiculo("");
    setPlaca("");
    setStatus("ativo");
    setFormErrors({});
    setFormError(null);
    setShowAddModal(true);
  }

  // Abre modal de edição
  function openEditModal(item: Associado) {
    setEditingItem(item);
    setNome(item.nome);
    // Aplica formatação de CPF
    const digits = normalizeCpf(item.cpf);
    setCpf(formatCpf(digits));
    setVeiculo(item.veiculo);
    setPlaca(item.placa);
    setStatus((item.status as "ativo" | "inativo") ?? "ativo");
    setFormErrors({});
    setFormError(null);
  }

  // Manipuladores de inputs com máscaras idênticas ao cadastro público
  function handleCpfInputChange(value: string) {
    const digits = normalizeCpf(value).slice(0, 11);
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

  function handlePlacaInputChange(value: string) {
    const cleaned = value.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 7);
    setPlaca(cleaned);
  }

  // Ação: Quick status toggle (Ativar / Inativar em um clique)
  async function toggleStatus(item: Associado) {
    const nextStatus = item.status === "ativo" ? "inativo" : "ativo";
    try {
      const res = await fetch(`/api/admin/associados/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        fetchUpdatedList(search);
      }
    } catch (err) {
      console.error(err);
    }
  }

  // Ação: Excluir associado
  async function handleDelete() {
    if (!confirmDeleteId) return;
    try {
      const res = await fetch(`/api/admin/associados/${confirmDeleteId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setConfirmDeleteId(null);
        fetchUpdatedList(search);
      } else {
        alert("Não foi possível excluir o associado.");
      }
    } catch (err) {
      console.error(err);
    }
  }

  // Enviar cadastro manual
  async function handleAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormErrors({});
    setFormError(null);
    setFormSubmitting(true);

    try {
      const res = await fetch("/api/admin/associados", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: formNome.trim(),
          cpf: normalizeCpf(formCpf),
          veiculo: formVeiculo.trim(),
          placa: normalizePlaca(formPlaca),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.fieldErrors) {
          const mapped: Record<string, string> = {};
          for (const [key, msgs] of Object.entries(data.fieldErrors)) {
            if (msgs && (msgs as string[]).length > 0) {
              mapped[key] = (msgs as string[])[0];
            }
          }
          setFormErrors(mapped);
        }
        setFormError(data.error ?? "Erro ao realizar cadastro.");
        return;
      }

      setShowAddModal(false);
      fetchUpdatedList(search);
      // Redireciona para a identificação criada conforme requisitos: "abrir a identificação individual"
      if (data.id) {
        router.push(`/associado/${data.id}`);
      }
    } catch {
      setFormError("Erro de conexão.");
    } finally {
      setFormSubmitting(false);
    }
  }

  // Enviar edição
  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem) return;

    setFormErrors({});
    setFormError(null);
    setFormSubmitting(true);

    try {
      const res = await fetch("/api/admin/associados", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingItem.id,
          nome: formNome.trim(),
          cpf: normalizeCpf(formCpf),
          veiculo: formVeiculo.trim(),
          placa: normalizePlaca(formPlaca),
          status: formStatus,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.fieldErrors) {
          const mapped: Record<string, string> = {};
          for (const [key, msgs] of Object.entries(data.fieldErrors)) {
            if (msgs && (msgs as string[]).length > 0) {
              mapped[key] = (msgs as string[])[0];
            }
          }
          setFormErrors(mapped);
        }
        setFormError(data.error ?? "Erro ao atualizar cadastro.");
        return;
      }

      setEditingItem(null);
      fetchUpdatedList(search);
    } catch {
      setFormError("Erro de conexão.");
    } finally {
      setFormSubmitting(false);
    }
  }

  return (
    <div>
      {/* Cabeçalho */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white font-bold text-lg">
              A
            </div>
            <div>
              <div className="font-semibold text-lg tracking-tight">AMABA</div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500 font-medium -mt-1">
                Administração
              </div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 active:scale-95"
          >
            Sair
          </button>
        </div>
      </header>

      {/* Conteúdo principal */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {/* Indicadores */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="text-sm font-medium text-slate-500">Total de associados</div>
            <div className="mt-2 text-4xl font-extrabold text-slate-950">{stats.total}</div>
          </div>
          <div className="rounded-3xl border border-emerald-100 bg-emerald-50/50 p-6 shadow-sm">
            <div className="text-sm font-medium text-slate-600">Associados ativos</div>
            <div className="mt-2 text-4xl font-extrabold text-emerald-700">🟢 {stats.ativo}</div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="text-sm font-medium text-slate-500">Associados inativos</div>
            <div className="mt-2 text-4xl font-extrabold text-red-600">🔴 {stats.inativo}</div>
          </div>
        </div>

        {/* Barra de controle */}
        <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <span className="absolute inset-y-0 left-4 flex items-center text-slate-400 pointer-events-none">
              🔍
            </span>
            <input
              type="text"
              placeholder="Buscar associado por nome, CPF ou placa..."
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="h-12 w-full rounded-2xl border border-slate-300 bg-white pl-11 pr-4 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          <button
            onClick={openAddModal}
            className="inline-flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 active:scale-95"
          >
            <span>+</span> Novo associado
          </button>
        </div>

        {/* Listagem */}
        <div className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          {items.length === 0 ? (
            <div className="px-6 py-16 text-center text-slate-500">
              <div className="text-4xl mb-2">📋</div>
              <p className="text-base font-medium">Nenhum associado encontrado.</p>
              {search && <p className="text-xs text-slate-400 mt-1">Limpe sua busca para ver todos.</p>}
            </div>
          ) : (
            <>
              {/* Tabela Desktop */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                      <th className="px-6 py-4">Nome</th>
                      <th className="px-6 py-4">CPF</th>
                      <th className="px-6 py-4">Veículo</th>
                      <th className="px-6 py-4">Placa</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                    {items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/50">
                        <td className="px-6 py-4 font-semibold text-slate-950">{item.nome}</td>
                        <td className="px-6 py-4 font-mono">{maskCpf(item.cpf)}</td>
                        <td className="px-6 py-4">{item.veiculo}</td>
                        <td className="px-6 py-4 font-mono tracking-wider">{item.placa}</td>
                        <td className="px-6 py-4">
                          <button
                            onClick={() => toggleStatus(item)}
                            title="Clique para alterar o status"
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold cursor-pointer transition active:scale-95 bg-slate-100 hover:bg-slate-200"
                          >
                            {item.status === "ativo" ? (
                              <span className="text-emerald-700">🟢 Ativo</span>
                            ) : (
                              <span className="text-red-700">🔴 Inativo</span>
                            )}
                          </button>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <Link
                              href={`/associado/${item.id}`}
                              className="text-emerald-700 font-semibold hover:underline"
                            >
                              Visualizar
                            </Link>
                            <Link
                              href={`/associado/${item.id}/portaria`}
                              className="text-slate-600 font-medium hover:underline"
                            >
                              Portaria
                            </Link>
                            <button
                              onClick={() => openEditModal(item)}
                              className="text-indigo-600 font-semibold hover:underline cursor-pointer"
                            >
                              Editar
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="text-red-600 font-semibold hover:underline cursor-pointer"
                            >
                              Excluir
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Cards Mobile */}
              <div className="grid gap-4 p-4 md:hidden">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm space-y-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-950 text-base leading-tight">
                          {item.nome}
                        </div>
                        <div className="text-xs text-slate-500 font-mono mt-1">
                          CPF: {maskCpf(item.cpf)}
                        </div>
                      </div>
                      <button
                        onClick={() => toggleStatus(item)}
                        className="shrink-0 inline-flex items-center gap-1 rounded-full bg-slate-50 border border-slate-200 px-2 py-1 text-xs font-semibold"
                      >
                        {item.status === "ativo" ? "🟢 Ativo" : "🔴 Inativo"}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-xs border-t border-slate-50 pt-3">
                      <div>
                        <div className="text-slate-400 uppercase tracking-wider font-medium">Veículo</div>
                        <div className="font-semibold text-slate-800 mt-0.5">{item.veiculo}</div>
                      </div>
                      <div>
                        <div className="text-slate-400 uppercase tracking-wider font-medium">Placa</div>
                        <div className="font-semibold text-slate-800 mt-0.5 font-mono tracking-wider">
                          {item.placa}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-50 text-sm">
                      <Link
                        href={`/associado/${item.id}`}
                        className="text-emerald-700 font-semibold hover:underline"
                      >
                        Visualizar
                      </Link>
                      <span className="text-slate-200">|</span>
                      <Link
                        href={`/associado/${item.id}/portaria`}
                        className="text-slate-600 font-medium hover:underline"
                      >
                        Portaria
                      </Link>
                      <span className="text-slate-200">|</span>
                      <button
                        onClick={() => openEditModal(item)}
                        className="text-indigo-600 font-semibold hover:underline"
                      >
                        Editar
                      </button>
                      <span className="text-slate-200">|</span>
                      <button
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="text-red-600 font-semibold hover:underline"
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* MODAL: Novo Associado */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-3xl p-6 shadow-xl ring-1 ring-slate-200">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="text-xl font-bold text-slate-950">Cadastrar Novo Associado</h3>
                <p className="text-xs text-slate-500 mt-0.5">Cadastro manual administrativo</p>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Nome completo</label>
                <input
                  type="text"
                  required
                  placeholder="Digite o nome completo"
                  value={formNome}
                  onChange={(e) => setNome(e.target.value)}
                  className="h-12 rounded-xl border border-slate-300 px-4 text-sm"
                />
                {formErrors.nome && <p className="text-xs text-red-600">{formErrors.nome}</p>}
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">CPF</label>
                <input
                  type="text"
                  required
                  placeholder="000.000.000-00"
                  value={formCpf}
                  onChange={(e) => handleCpfInputChange(e.target.value)}
                  className="h-12 rounded-xl border border-slate-300 px-4 text-sm"
                />
                {formErrors.cpf && <p className="text-xs text-red-600">{formErrors.cpf}</p>}
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Veículo</label>
                <input
                  type="text"
                  required
                  placeholder="Ex.: Chevrolet Tracker"
                  value={formVeiculo}
                  onChange={(e) => setVeiculo(e.target.value)}
                  className="h-12 rounded-xl border border-slate-300 px-4 text-sm"
                />
                {formErrors.veiculo && <p className="text-xs text-red-600">{formErrors.veiculo}</p>}
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Placa</label>
                <input
                  type="text"
                  required
                  placeholder="ABC1D23"
                  value={formPlaca}
                  onChange={(e) => handlePlacaInputChange(e.target.value)}
                  className="h-12 rounded-xl border border-slate-300 px-4 text-sm font-mono uppercase"
                />
                {formErrors.placa && <p className="text-xs text-red-600">{formErrors.placa}</p>}
              </div>

              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="h-11 px-4 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 bg-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="h-11 px-6 rounded-xl bg-emerald-600 text-white text-sm font-semibold shadow-sm"
                >
                  {formSubmitting ? "Cadastrando..." : "Confirmar Cadastro"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Editar Associado */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-3xl p-6 shadow-xl ring-1 ring-slate-200">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="text-xl font-bold text-slate-950">Editar Associado</h3>
                <p className="text-xs text-slate-500 mt-0.5">Altere os dados do cadastro</p>
              </div>
              <button
                onClick={() => setEditingItem(null)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Nome completo</label>
                <input
                  type="text"
                  required
                  value={formNome}
                  onChange={(e) => setNome(e.target.value)}
                  className="h-12 rounded-xl border border-slate-300 px-4 text-sm"
                />
                {formErrors.nome && <p className="text-xs text-red-600">{formErrors.nome}</p>}
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">CPF</label>
                <input
                  type="text"
                  required
                  value={formCpf}
                  onChange={(e) => handleCpfInputChange(e.target.value)}
                  className="h-12 rounded-xl border border-slate-300 px-4 text-sm"
                />
                {formErrors.cpf && <p className="text-xs text-red-600">{formErrors.cpf}</p>}
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Veículo</label>
                <input
                  type="text"
                  required
                  value={formVeiculo}
                  onChange={(e) => setVeiculo(e.target.value)}
                  className="h-12 rounded-xl border border-slate-300 px-4 text-sm"
                />
                {formErrors.veiculo && <p className="text-xs text-red-600">{formErrors.veiculo}</p>}
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Placa</label>
                <input
                  type="text"
                  required
                  value={formPlaca}
                  onChange={(e) => handlePlacaInputChange(e.target.value)}
                  className="h-12 rounded-xl border border-slate-300 px-4 text-sm font-mono uppercase"
                />
                {formErrors.placa && <p className="text-xs text-red-600">{formErrors.placa}</p>}
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Status do cadastro</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                    <input
                      type="radio"
                      name="status"
                      value="ativo"
                      checked={formStatus === "ativo"}
                      onChange={() => setStatus("ativo")}
                      className="accent-emerald-600"
                    />
                    <span>🟢 Ativo</span>
                  </label>
                  <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                    <input
                      type="radio"
                      name="status"
                      value="inativo"
                      checked={formStatus === "inativo"}
                      onChange={() => setStatus("inativo")}
                      className="accent-red-600"
                    />
                    <span>🔴 Inativo</span>
                  </label>
                </div>
              </div>

              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="h-11 px-4 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 bg-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="h-11 px-6 rounded-xl bg-emerald-600 text-white text-sm font-semibold shadow-sm"
                >
                  {formSubmitting ? "Salvando..." : "Salvar Alterações"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRMAÇÃO: Excluir */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-xl ring-1 ring-slate-200">
            <h3 className="text-lg font-bold text-slate-950">Deseja realmente excluir este associado?</h3>
            <p className="text-sm text-slate-600 mt-2">
              Esta ação excluirá permanentemente o cadastro e invalidará o QR Code associado. Não é possível desfazer.
            </p>

            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="h-11 px-4 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 bg-white"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="h-11 px-5 rounded-xl bg-red-600 text-white text-sm font-semibold shadow-sm"
              >
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
