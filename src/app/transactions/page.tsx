"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useMemo, useRef } from "react";
import Layout from "@/components/Layout";
import TransactionModal from "@/components/TransactionModal";
import { downloadTransactionsCSV } from "@/lib/export";
import {
  Receipt,
  Plus,
  Trash2,
  Download,
  Calendar,
  Upload,
  CheckCircle2,
  X,
  FileSpreadsheet,
} from "lucide-react";

interface Transaction {
  id: string;
  type: "INCOME" | "EXPENSE";
  amount: number;
  description: string;
  date: string;
  category?: string;
  businessSector?: string;
  isPersonal?: boolean;
  client?: { name: string };
}

interface ParsedBankEntry {
  externalId: string;
  date: string;
  amount: number;
  type: "INCOME" | "EXPENSE";
  description: string;
  isPersonal: boolean;
  category: string;
  businessSector: "SERVICE" | "COMMERCE" | "INDUSTRY" | "TRANSPORT";
}

const MONTH_NAMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

export default function TransactionsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [previewEntries, setPreviewEntries] = useState<ParsedBankEntry[]>([]);
  const [importingOfx, setImportingOfx] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const currentDate = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(currentDate.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(currentDate.getMonth());
  const [typeFilter, setTypeFilter] = useState<"ALL" | "INCOME" | "EXPENSE" | "PERSONAL">("ALL");

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    } else if (status === "authenticated") {
      loadData();
    }
  }, [status, router]);

  const loadData = async () => {
    try {
      setLoading(true);
      const resTx = await fetch("/api/transactions");
      if (resTx.ok) {
        const dataTx = await resTx.json();
        setTransactions(dataTx);
      }
    } catch (err) {
      console.error("Erro ao carregar dados de transações:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Confirma o estorno/exclusão deste lançamento do Livro Caixa?")) return;

    try {
      const res = await fetch(`/api/transactions?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        loadData();
      }
    } catch (err) {
      console.error("Erro ao deletar transação:", err);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const format = file.name.toLowerCase().endsWith(".ofx") ? "OFX" : "CSV";

      const res = await fetch("/api/transactions/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "parse",
          content: text,
          format,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setPreviewEntries(data.entries || []);
      } else {
        alert("Formato de arquivo inválido. Utilize arquivos padrão .OFX ou .CSV bancário.");
      }
    } catch (err) {
      console.error("Erro ao ler arquivo de extrato:", err);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleConfirmImport = async () => {
    if (previewEntries.length === 0) return;
    try {
      setImportingOfx(true);
      const res = await fetch("/api/transactions/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "import",
          entries: previewEntries,
        }),
      });

      if (res.ok) {
        const result = await res.json();
        setImportFeedback(
          `Conciliação concluída: ${result.importedCount} lançamento(s) escriturados (${result.skippedDuplicates} duplicidades ignoradas).`
        );
        setPreviewEntries([]);
        loadData();
        setTimeout(() => setImportFeedback(null), 6000);
      } else {
        const err = await res.json().catch(() => ({}));
        if (err.upgradeRequired) {
          if (confirm(`${err.error}\n\nDeseja acessar o módulo de licenciamento agora?`)) {
            router.push("/plans");
          }
        } else {
          alert(err.error || "Erro ao confirmar conciliação.");
        }
      }
    } catch (err) {
      console.error("Erro ao confirmar conciliação:", err);
    } finally {
      setImportingOfx(false);
    }
  };

  const togglePreviewPersonal = (index: number) => {
    setPreviewEntries((prev) =>
      prev.map((item, idx) =>
        idx === index
          ? {
              ...item,
              isPersonal: !item.isPersonal,
              category: !item.isPersonal ? "Retirada Pessoal / PF" : "Operacional PJ",
            }
          : item
      )
    );
  };

  const monthlyTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      const d = new Date(tx.date);
      const matchMonth = d.getMonth() === selectedMonth && d.getFullYear() === selectedYear;
      if (!matchMonth) return false;

      if (typeFilter === "INCOME") return tx.type === "INCOME";
      if (typeFilter === "EXPENSE") return tx.type === "EXPENSE" && !tx.isPersonal;
      if (typeFilter === "PERSONAL") return Boolean(tx.isPersonal);
      return true;
    });
  }, [transactions, selectedMonth, selectedYear, typeFilter]);

  const monthSummary = useMemo(() => {
    let incomePJ = 0;
    let expensePJ = 0;
    let personalPF = 0;

    transactions.forEach((tx) => {
      const d = new Date(tx.date);
      if (d.getMonth() === selectedMonth && d.getFullYear() === selectedYear) {
        const val = Number(tx.amount);
        if (tx.type === "INCOME") incomePJ += val;
        if (tx.type === "EXPENSE") {
          if (tx.isPersonal) personalPF += val;
          else expensePJ += val;
        }
      }
    });

    const netBusinessProfit = incomePJ - expensePJ;
    const suggestedProLabore = Math.max(0, netBusinessProfit * 0.8);

    return {
      income: incomePJ,
      expensePJ,
      personalPF,
      balance: incomePJ - expensePJ - personalPF,
      netBusinessProfit,
      suggestedProLabore,
    };
  }, [transactions, selectedMonth, selectedYear]);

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
        <TransactionModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccess={loadData}
        />

        <input
          ref={fileInputRef}
          type="file"
          accept=".ofx,.csv"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* CABEÇALHO CORPORATIVO */}
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <Receipt className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                Escrituração de Livro Caixa & Conciliação Bancária
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Segregação patrimonial entre Pessoa Jurídica (PJ) e Pessoa Física (PF), importação de extratos OFX/CSV e apuração de pró-labore.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center space-x-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg text-white bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Lançamento</span>
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 border border-slate-300 dark:border-slate-700 transition-colors"
            >
              <Upload className="w-3.5 h-3.5 text-blue-600" />
              <span>Importar OFX / CSV</span>
            </button>

            <button
              onClick={() => downloadTransactionsCSV(monthlyTransactions)}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 border border-slate-300 dark:border-slate-700 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Exportar Razão CSV</span>
            </button>
          </div>
        </div>

        {importFeedback && (
          <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{importFeedback}</span>
          </div>
        )}

        {/* PAINEL DE CONCILIAÇÃO BANCÁRIA OFX/CSV */}
        {previewEntries.length > 0 && (
          <div className="rounded-xl bg-white dark:bg-slate-900 border-2 border-blue-600 shadow-md overflow-hidden">
            <div className="p-4 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center space-x-2.5">
                <FileSpreadsheet className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Pré-Validação de Conciliação Bancária ({previewEntries.length} registros)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Verifique a classificação contábil entre Operacional PJ e Retirada PF antes da efetivação.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPreviewEntries([])}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700 flex items-center space-x-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Descartar</span>
                </button>
                <button
                  onClick={handleConfirmImport}
                  disabled={importingOfx}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white flex items-center space-x-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {importingOfx ? "Escriturando..." : `Efetivar Conciliação (${previewEntries.length})`}
                  </span>
                </button>
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 text-[10px] font-bold uppercase text-slate-500">
                    <th className="py-2.5 px-4">Data</th>
                    <th className="py-2.5 px-4">Histórico Bancário</th>
                    <th className="py-2.5 px-4">Centro de Custo</th>
                    <th className="py-2.5 px-4 text-right">Valor (R$)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {previewEntries.map((item, idx) => (
                    <tr key={item.externalId + idx}>
                      <td className="py-2.5 px-4 font-mono text-slate-500">{item.date}</td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                        {item.description}
                      </td>
                      <td className="py-2.5 px-4">
                        {item.type === "EXPENSE" ? (
                          <button
                            type="button"
                            onClick={() => togglePreviewPersonal(idx)}
                            className={`px-2 py-0.5 rounded font-bold text-[10px] uppercase border ${
                              item.isPersonal
                                ? "bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border-amber-300"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300"
                            }`}
                          >
                            {item.isPersonal ? "Retirada PF" : "Operacional PJ"}
                          </button>
                        ) : (
                          <span className="px-2 py-0.5 rounded font-bold text-[10px] uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Receita PJ
                          </span>
                        )}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono font-bold ${
                          item.type === "INCOME" ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {item.type === "INCOME" ? "+" : "-"} R$ {item.amount.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* BALANCETE MENSAL DE SEGREGAÇÃO PJ x PF & PRÓ-LABORE */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Receita Bruta PJ ({MONTH_NAMES[selectedMonth]})
            </span>
            <p className="text-2xl font-mono font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
              + R$ {monthSummary.income.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </p>
            <span className="text-[11px] text-slate-500">Faturamento operacional</span>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Despesas Dedutíveis PJ
            </span>
            <p className="text-2xl font-mono font-bold text-rose-700 dark:text-rose-400 mt-1 tabular-nums">
              - R$ {monthSummary.expensePJ.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </p>
            <span className="text-[11px] text-slate-500">Custos da atividade empresarial</span>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 block">
              Distribuição / Retiradas PF
            </span>
            <p className="text-2xl font-mono font-bold text-amber-700 dark:text-amber-400 mt-1 tabular-nums">
              R$ {monthSummary.personalPF.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </p>
            <span className="text-[11px] text-slate-500">Desembolsos pessoais do titular</span>
          </div>

          <div className="p-5 rounded-xl bg-[#0f172a] text-white border border-slate-800 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Teto de Pró-Labore Recomendado
            </span>
            <p className="text-2xl font-mono font-bold text-blue-400 mt-1 tabular-nums">
              R$ {monthSummary.suggestedProLabore.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </p>
            <span className="text-[11px] text-slate-400">
              80% do resultado líquido PJ (20% reserva)
            </span>
          </div>
        </div>

        {/* BARRA DE COMPETÊNCIA E FILTROS */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <div className="flex items-center space-x-2">
              <span className="text-xs font-semibold text-slate-500">Competência:</span>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value, 10))}
                className="bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 focus:outline-none"
              >
                {MONTH_NAMES.map((name, i) => (
                  <option key={name} value={i}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
                className="bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-semibold text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 focus:outline-none"
              >
                {[2024, 2025, 2026, 2027].map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
            {[
              { id: "ALL", label: "Todos os Centros" },
              { id: "INCOME", label: "Receitas PJ" },
              { id: "EXPENSE", label: "Despesas PJ" },
              { id: "PERSONAL", label: "Retiradas PF" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setTypeFilter(tab.id as any)}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                  typeFilter === tab.id
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* RAZÃO ANALÍTICO DO LIVRO CAIXA (TABELA CONTÁBIL) */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Razão Analítico — {MONTH_NAMES[selectedMonth]} / {selectedYear}
            </h3>
            <span className="text-xs text-slate-500 font-mono">
              {monthlyTransactions.length} registro(s)
            </span>
          </div>

          {monthlyTransactions.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Nenhum lançamento escriturado na competência {MONTH_NAMES[selectedMonth]}/{selectedYear}.
              </p>
              <div className="flex justify-center gap-2">
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg text-white bg-slate-900 dark:bg-blue-600"
                >
                  + Novo Lançamento
                </button>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 text-xs font-semibold rounded-lg text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                >
                  Importar Extrato OFX/CSV
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Data</th>
                    <th className="py-3 px-4">Histórico / Descrição</th>
                    <th className="py-3 px-4">Tomador / Vínculo</th>
                    <th className="py-3 px-4">Classificação</th>
                    <th className="py-3 px-4 text-right">Valor (R$)</th>
                    <th className="py-3 px-4 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  {monthlyTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                        {new Date(tx.date).toLocaleDateString("pt-BR")}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                        {tx.description}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {tx.client?.name || tx.category || "Operação Direta"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                            tx.type === "INCOME"
                              ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                              : tx.isPersonal
                              ? "bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          {tx.type === "INCOME"
                            ? `Receita PJ (${tx.businessSector || "SERVICE"})`
                            : tx.isPersonal
                            ? "Retirada PF"
                            : "Despesa PJ"}
                        </span>
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-bold whitespace-nowrap tabular-nums ${
                          tx.type === "INCOME"
                            ? "text-emerald-700 dark:text-emerald-400"
                            : tx.isPersonal
                            ? "text-amber-700 dark:text-amber-400"
                            : "text-rose-700 dark:text-rose-400"
                        }`}
                      >
                        {tx.type === "INCOME" ? "+" : "-"} R${" "}
                        {Number(tx.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => handleDelete(tx.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded transition-colors"
                          title="Estornar Lançamento"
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
