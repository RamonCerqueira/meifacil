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
  TrendingUp,
  TrendingDown,
  Layers,
  Download,
  Calendar,
  Filter,
  ArrowUpRight,
  Wallet,
  Upload,
  Building2,
  UserCheck,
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

  // Conciliação Bancária OFX/CSV state
  const [previewEntries, setPreviewEntries] = useState<ParsedBankEntry[]>([]);
  const [importingOfx, setImportingOfx] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  // Month & Type Filter State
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
    if (!confirm("Deseja realmente excluir esta transação?")) return;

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
        alert("Não foi possível ler o arquivo selecionado. Use um extrato .OFX ou .CSV válido.");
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
          `✓ ${result.importedCount} lançamento(s) conciliados com sucesso (${result.skippedDuplicates} duplicados ignorados).`
        );
        setPreviewEntries([]);
        loadData();
        setTimeout(() => setImportFeedback(null), 6000);
      } else {
        const err = await res.json().catch(() => ({}));
        if (err.upgradeRequired) {
          if (confirm(`${err.error}\n\nDeseja abrir a página de planos agora?`)) {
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

  // Filtragem mensal de transações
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

  // Resumo Financeiro do Mês Selecionado com Separação PJ x PF e Pró-Labore Sugerido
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
    const suggestedProLabore = Math.max(0, netBusinessProfit * 0.8); // 80% pró-labore seguro, 20% reserva de caixa PJ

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
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  if (!session) return null;

  return (
    <Layout>
      <div className="space-y-8">
        <TransactionModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccess={loadData}
        />

        {/* INPUT OCULTO PARA EXTRATO OFX / CSV */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".ofx,.csv"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* CABEÇALHO */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <Receipt className="w-6 h-6" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                Livro Caixa, Conciliação OFX & Pró-Labore
              </h1>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
              Separe o dinheiro pessoal (PF) do caixa do negócio (PJ), importe extratos bancários OFX/CSV sem digitar manualmente e descubra seu pró-labore seguro.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center justify-center space-x-2 px-5 py-3 text-sm font-bold rounded-xl text-white bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 hover:from-indigo-500 hover:to-purple-500 shadow-lg shadow-indigo-500/25 active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>+ Novo Lançamento</span>
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center space-x-2 px-4 py-3 text-xs font-bold rounded-xl text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 transition-all"
            >
              <Upload className="w-4 h-4" />
              <span>Importar Extrato OFX/CSV</span>
            </button>

            <button
              onClick={() => downloadTransactionsCSV(monthlyTransactions)}
              className="inline-flex items-center justify-center space-x-2 px-4 py-3 text-xs font-bold rounded-xl text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 border border-slate-300/60 dark:border-slate-700 transition-all"
            >
              <Download className="w-4 h-4 text-indigo-500" />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>

        {importFeedback && (
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{importFeedback}</span>
          </div>
        )}

        {/* MODAL / PAINEL DE CONCILIAÇÃO BANCÁRIA OFX/CSV */}
        {previewEntries.length > 0 && (
          <div className="p-6 rounded-3xl bg-indigo-50/70 dark:bg-indigo-950/30 border-2 border-indigo-500/50 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center space-x-2.5">
                <FileSpreadsheet className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white">
                    Conciliação Inteligente de Extrato ({previewEntries.length} lançamentos identificados)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Revise a separação automática entre Conta do Negócio (PJ) e Retiradas Pessoais (PF) antes de confirmar.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPreviewEntries([])}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center space-x-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancelar</span>
                </button>
                <button
                  onClick={handleConfirmImport}
                  disabled={importingOfx}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md flex items-center space-x-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {importingOfx ? "Conciliando..." : `Confirmar Importação (${previewEntries.length})`}
                  </span>
                </button>
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {previewEntries.map((item, idx) => (
                <div
                  key={item.externalId + idx}
                  className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center space-x-3">
                    <span className="font-mono text-slate-400">{item.date}</span>
                    <span className="font-bold text-slate-900 dark:text-white">{item.description}</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    {item.type === "EXPENSE" && (
                      <button
                        type="button"
                        onClick={() => togglePreviewPersonal(idx)}
                        className={`px-2.5 py-1 rounded-lg font-bold text-[10px] border transition-all ${
                          item.isPersonal
                            ? "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border-amber-300"
                            : "bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border-indigo-200"
                        }`}
                      >
                        {item.isPersonal ? "🏠 Pessoal (PF)" : "🏢 Negócio (PJ)"}
                      </button>
                    )}
                    <span
                      className={`font-black ${
                        item.type === "INCOME" ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {item.type === "INCOME" ? "+" : "-"} R$ {item.amount.toFixed(2)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PAINEL DE SEPARAÇÃO CONTA PESSOAL (PF) X NEGÓCIO (PJ) & PRÓ-LABORE SUGERIDO */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 block">
                Receitas PJ ({MONTH_NAMES[selectedMonth]})
              </span>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                + R$ {monthSummary.income.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[11px] text-slate-400">Faturamento bruto do CNPJ</span>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <ArrowUpRight className="w-6 h-6" />
            </div>
          </div>

          <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 block">
                Custos do Negócio (PJ)
              </span>
              <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
                - R$ {monthSummary.expensePJ.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[11px] text-slate-400">Despesas operacionais dedutíveis</span>
            </div>
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
              <Building2 className="w-6 h-6" />
            </div>
          </div>

          <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-500 block">
                Retiradas Pessoais (PF)
              </span>
              <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
                R$ {monthSummary.personalPF.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[11px] text-slate-400">Contas pessoais / família</span>
            </div>
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <UserCheck className="w-6 h-6" />
            </div>
          </div>

          <div className="p-5 rounded-3xl bg-gradient-to-br from-indigo-600 to-purple-700 text-white shadow-lg flex items-center justify-between">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-200 block">
                Pró-Labore Seguro Sugerido
              </span>
              <p className="text-2xl font-black text-white mt-1">
                R$ {monthSummary.suggestedProLabore.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[11px] text-indigo-100">
                80% do lucro líquido PJ (20% reserva)
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-white/15 text-white">
              <Wallet className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* BARRA DE SELEÇÃO DE MÊS E ANO */}
        <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <Calendar className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                Período de Apuração
              </span>
              <div className="flex items-center space-x-2">
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(parseInt(e.target.value, 10))}
                  className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-black text-sm px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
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
                  className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-black text-sm px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  {[2024, 2025, 2026, 2027].map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* FILTRO POR TIPO (TODOS / RECEITAS / DESPESAS PJ / PESSOAL PF) */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-2xl">
            <button
              onClick={() => setTypeFilter("ALL")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                typeFilter === "ALL"
                  ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              Todos
            </button>
            <button
              onClick={() => setTypeFilter("INCOME")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                typeFilter === "INCOME"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              Receitas PJ
            </button>
            <button
              onClick={() => setTypeFilter("EXPENSE")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                typeFilter === "EXPENSE"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              Despesas PJ
            </button>
            <button
              onClick={() => setTypeFilter("PERSONAL")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                typeFilter === "PERSONAL"
                  ? "bg-amber-600 text-white shadow-xs"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              Retiradas Pessoais (PF)
            </button>
          </div>
        </div>

        {/* LISTAGEM DO LIVRO CAIXA MENSAL */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center space-x-2">
              <Filter className="w-4 h-4 text-indigo-500" />
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Lançamentos de {MONTH_NAMES[selectedMonth]} de {selectedYear}
              </h3>
            </div>
            <span className="text-xs text-slate-500 font-semibold px-2.5 py-1 bg-slate-100 dark:bg-slate-800 rounded-full">
              {monthlyTransactions.length} {monthlyTransactions.length === 1 ? "Lançamento" : "Lançamentos"}
            </span>
          </div>

          {monthlyTransactions.length === 0 ? (
            <div className="p-12 text-center text-slate-500 dark:text-slate-400 space-y-3">
              <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
                <Layers className="w-8 h-8" />
              </div>
              <div>
                <p className="text-base font-bold text-slate-700 dark:text-slate-300">
                  Nenhum lançamento registrado em {MONTH_NAMES[selectedMonth]} de {selectedYear}.
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Adicione manualmente ou importe seu extrato OFX/CSV do banco.
                </p>
              </div>
              <div className="flex justify-center gap-2">
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="inline-flex items-center space-x-2 px-5 py-2.5 text-xs font-bold rounded-xl text-white bg-indigo-600 hover:bg-indigo-700 transition-all shadow-md"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Adicionar Lançamento</span>
                </button>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center space-x-2 px-5 py-2.5 text-xs font-bold rounded-xl text-emerald-700 bg-emerald-50 border border-emerald-200"
                >
                  <Upload className="w-4 h-4" />
                  <span>Importar OFX/CSV</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {monthlyTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all"
                >
                  <div className="flex items-start space-x-4 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 font-black mt-0.5 ${
                        tx.type === "INCOME"
                          ? "bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400"
                          : tx.isPersonal
                          ? "bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400"
                          : "bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {tx.type === "INCOME" ? (
                        <TrendingUp className="w-5 h-5" />
                      ) : (
                        <TrendingDown className="w-5 h-5" />
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {tx.description}
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                            tx.type === "INCOME"
                              ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400"
                              : tx.isPersonal
                              ? "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400"
                              : "bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400"
                          }`}
                        >
                          {tx.type === "INCOME"
                            ? "Receita PJ"
                            : tx.isPersonal
                            ? "🏠 Pessoal (PF)"
                            : "🏢 Despesa PJ"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span>📅 {new Date(tx.date).toLocaleDateString("pt-BR")}</span>
                        {tx.client && <span>👤 {tx.client.name}</span>}
                        {tx.category && <span>📂 {tx.category}</span>}
                        {tx.type === "INCOME" && <span>🏷️ {tx.businessSector || "SERVICE"}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end space-x-4 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-200 dark:border-slate-700">
                    <span
                      className={`text-base font-black ${
                        tx.type === "INCOME"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : tx.isPersonal
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {tx.type === "INCOME" ? "+" : "-"} R${" "}
                      {Number(tx.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </span>

                    <button
                      onClick={() => handleDelete(tx.id)}
                      className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors"
                      title="Excluir Transação"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
