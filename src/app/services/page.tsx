"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useMemo } from "react";
import Layout from "@/components/Layout";
import ServiceModal from "@/components/ServiceModal";
import { Briefcase, Plus, Trash2, Search, X } from "lucide-react";

interface Service {
  id: string;
  name: string;
  description?: string;
  price: number;
}

export default function ServicesPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalInitialName, setModalInitialName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    } else if (status === "authenticated") {
      loadServices();
    }
  }, [status, router]);

  const loadServices = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/services");
      if (res.ok) {
        const data = await res.json();
        setServices(data);
      }
    } catch (err) {
      console.error("Erro ao carregar serviços:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Confirma a exclusão deste item do catálogo de serviços?")) return;

    try {
      const res = await fetch(`/api/services?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        loadServices();
      }
    } catch (err) {
      console.error("Erro ao deletar serviço:", err);
    }
  };

  const handleOpenModal = (initialName = "") => {
    setModalInitialName(initialName);
    setIsModalOpen(true);
  };

  const filteredServices = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    if (!term) return services;

    return services.filter((srv) => {
      const matchName = srv.name.toLowerCase().includes(term);
      const matchDesc = srv.description ? srv.description.toLowerCase().includes(term) : false;
      return matchName || matchDesc;
    });
  }, [services, searchQuery]);

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6f9] dark:bg-[#0b0f19]">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent" />
      </div>
    );
  }

  if (!session) return null;

  return (
    <Layout>
      <div className="space-y-6">
        <ServiceModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccess={loadServices}
          initialName={modalInitialName}
        />

        {/* CABEÇALHO CORPORATIVO */}
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <Briefcase className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                Catálogo Técnico de Serviços e Preços
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Padronização de itens e tabelas de honorários/serviços para faturamento rápido.
            </p>
          </div>

          <button
            onClick={() => handleOpenModal()}
            className="inline-flex items-center space-x-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg text-white bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Cadastrar Serviço</span>
          </button>
        </div>

        {/* BARRA DE PESQUISA */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Pesquisar item por nomenclatura ou especificação técnica..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-9 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <span className="text-xs font-mono text-slate-500 shrink-0">
            Total: <strong>{filteredServices.length}</strong> item(ns)
          </span>
        </div>

        {/* TABELA DE SERVIÇOS */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          {filteredServices.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Nenhum item cadastrado no catálogo de serviços.
              </p>
              <button
                onClick={() => handleOpenModal(searchQuery)}
                className="inline-flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold rounded-lg text-white bg-slate-900 dark:bg-blue-600"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Cadastrar Serviço</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Nomenclatura do Serviço</th>
                    <th className="py-3 px-4">Especificação Técnica</th>
                    <th className="py-3 px-4 text-right">Valor Unitário (R$)</th>
                    <th className="py-3 px-4 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  {filteredServices.map((srv) => (
                    <tr
                      key={srv.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                        {srv.name}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {srv.description || "—"}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                        R$ {Number(srv.price).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => handleDelete(srv.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded transition-colors"
                          title="Excluir Item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
