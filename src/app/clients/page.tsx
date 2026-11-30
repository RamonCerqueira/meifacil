"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useMemo } from "react";
import Layout from "@/components/Layout";
import ClientModal from "@/components/ClientModal";
import { formatCpfCnpj } from "@/lib/validations";
import { Users, Plus, Trash2, Search, X } from "lucide-react";

interface Client {
  id: string;
  name: string;
  email?: string;
  cpfCnpj?: string;
  phone?: string;
  address?: string;
}

export default function ClientsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalInitialName, setModalInitialName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    } else if (status === "authenticated") {
      loadClients();
    }
  }, [status, router]);

  const loadClients = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/clients");
      if (res.ok) {
        const data = await res.json();
        setClients(data);
      }
    } catch (err) {
      console.error("Erro ao carregar clientes:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Confirma a exclusão deste tomador da base cadastral?")) return;

    try {
      const res = await fetch(`/api/clients?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        loadClients();
      }
    } catch (err) {
      console.error("Erro ao excluir cliente:", err);
    }
  };

  const handleOpenModal = (initialName = "") => {
    setModalInitialName(initialName);
    setIsModalOpen(true);
  };

  const filteredClients = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    if (!term) return clients;

    const cleanDigits = term.replace(/\D/g, "");
    return clients.filter((cli) => {
      const matchName = cli.name.toLowerCase().includes(term);
      const matchEmail = cli.email ? cli.email.toLowerCase().includes(term) : false;
      const matchDoc =
        cleanDigits.length > 0 && cli.cpfCnpj
          ? cli.cpfCnpj.replace(/\D/g, "").includes(cleanDigits)
          : false;
      return matchName || matchEmail || matchDoc;
    });
  }, [clients, searchQuery]);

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
        <ClientModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccess={loadClients}
          initialName={modalInitialName}
        />

        {/* CABEÇALHO CORPORATIVO */}
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <Users className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                Cadastro de Tomadores e Clientes (PF / PJ)
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Base unificada de clientes contratantes para faturamento, cobrança via Pix e emissão de recibos fiscais.
            </p>
          </div>

          <button
            onClick={() => handleOpenModal()}
            className="inline-flex items-center space-x-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg text-white bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Cadastrar Tomador</span>
          </button>
        </div>

        {/* BARRA DE PESQUISA */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Pesquisar tomador por Razão Social, Nome, CNPJ/CPF ou E-mail..."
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
            Total: <strong>{filteredClients.length}</strong> registro(s)
          </span>
        </div>

        {/* TABELA DE TOMADORES CADASTRADOS */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          {filteredClients.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Nenhum tomador localizado na base cadastral.
              </p>
              <button
                onClick={() => handleOpenModal(searchQuery)}
                className="inline-flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold rounded-lg text-white bg-slate-900 dark:bg-blue-600"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Cadastrar Tomador</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Razão Social / Nome</th>
                    <th className="py-3 px-4">CNPJ / CPF</th>
                    <th className="py-3 px-4">E-mail</th>
                    <th className="py-3 px-4">Telefone / WhatsApp</th>
                    <th className="py-3 px-4 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  {filteredClients.map((cli) => (
                    <tr
                      key={cli.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                        {cli.name}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                        {cli.cpfCnpj ? formatCpfCnpj(cli.cpfCnpj) : "—"}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {cli.email || "—"}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                        {cli.phone || "—"}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => handleDelete(cli.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded transition-colors"
                          title="Excluir Tomador"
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
