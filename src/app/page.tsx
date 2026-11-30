"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Layout from "@/components/Layout";
import Link from "next/link";
import FaturamentoChart from "@/components/FaturamentoChart";
import TransactionModal from "@/components/TransactionModal";
import { formatCpfCnpj } from "@/lib/validations";
import {
  TrendingUp,
  TrendingDown,
  ShieldCheck,
  Landmark,
  Plus,
  AlertTriangle,
  ArrowUpRight,
  Wallet,
  MessageCircle,
  CheckCircle2,
  Clock,
  QrCode,
  Upload,
  Building2,
} from "lucide-react";

interface FiscalData {
  targetYear: number;
  user: {
    name?: string;
    cpfCnpj?: string;
  };
  tetoStatus: {
    annualLimit: number;
    grossRevenueYear: number;
    remainingAmount: number;
    usedPercentage: number;
    monthsActive: number;
    isProportional: boolean;
    alertLevel: "NORMAL" | "WARNING" | "EXCEEDED";
    alertMessage: string;
  };
  irpfResult: {
    totalRevenue: number;
    totalExpenses: number;
    exemptProfit: number;
    accountingProfit: number;
    taxableIncome: number;
  };
  purchaseLimit: {
    totalExpenses: number;
    totalRevenue: number;
    purchaseLimit: number;
    isExceeded: boolean;
    usedPercentageOfRevenue: number;
  };
  currentDasStatus: "PENDING" | "PAID" | "OVERDUE";
  currentDasAmount: number;
}

interface CashflowData {
  days: number;
  currentBalance: number;
  initialBalance: number;
  monthlyGoal: number;
  monthIncomePJ: number;
  monthExpensePJ: number;
  monthPersonalPF: number;
  suggestedProLabore: number;
  safeToSpendToday: number;
  dasReserve: number;
  daysUntilDas: number;
  projectedBalanceDay20: number;
  projectedIncome: number;
  projectedExpenses: number;
  projectedNet: number;
  projectedBalance: number;
  overdueReceivablesTotal: number;
  upcomingReceivablesTotal: number;
  overdueClientsCount: number;
  receivables: Array<{
    id: string;
    receiptNumber: string;
    clientName: string;
    clientPhone?: string;
    description: string;
    amount: number;
    dueDate: string;
    daysUntil: number;
    isOverdue: boolean;
  }>;
  actionableAlerts: Array<{
    id: string;
    severity: "CRITICAL" | "WARNING" | "INFO";
    title: string;
    description: string;
    actionLabel: string;
    actionHref: string;
  }>;
  weeklyDigest?: {
    receivedMonth: number;
    toCollectTotal: number;
    toCollectClientsCount: number;
    projectedDay20: number;
    tetoUsedPercentage: number;
    daysUntilDas: number;
  };
}

interface Transaction {
  id: string;
  type: "INCOME" | "EXPENSE";
  amount: number;
  description: string;
  date: string;
  category?: string;
  businessSector?: string;
  isPersonal?: boolean;
}

export default function Dashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [fiscal, setFiscal] = useState<FiscalData | null>(null);
  const [cashflow, setCashflow] = useState<CashflowData | null>(null);
  const [projectionDays, setProjectionDays] = useState<30 | 60 | 90>(30);
  const [activation, setActivation] = useState<any>(null);
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    } else if (status === "authenticated") {
      fetchDashboardData(projectionDays);
    }
  }, [status, router]);

  const fetchDashboardData = async (daysWindow = projectionDays) => {
    try {
      setLoading(true);
      const [resFiscal, resTx, resCf, resMetrics] = await Promise.all([
        fetch("/api/fiscal"),
        fetch("/api/transactions"),
        fetch(`/api/cashflow?days=${daysWindow}`),
        fetch("/api/metrics"),
      ]);

      if (resFiscal.ok) setFiscal(await resFiscal.json());
      if (resTx.ok) {
        const txJson = await resTx.json();
        setRecentTransactions(txJson.slice(0, 6));
      }
      if (resCf.ok) setCashflow(await resCf.json());
      if (resMetrics.ok) {
        const mJson = await resMetrics.json();
        setActivation(mJson.userActivation);
      }
    } catch (err) {
      console.error("Erro ao carregar dashboard:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleProjectionChange = async (days: 30 | 60 | 90) => {
    const userPlan = (session?.user as any)?.plan || "FREE";
    if (days > 30 && userPlan === "FREE") {
      if (
        confirm(
          "A projeção de tesouraria para 60 e 90 dias requer licença PRO ou PREMIUM.\n\nDeseja acessar o módulo de licenciamento?"
        )
      ) {
        router.push("/plans");
      }
      return;
    }
    setProjectionDays(days);
    try {
      const resCf = await fetch(`/api/cashflow?days=${days}`);
      if (resCf.ok) setCashflow(await resCf.json());
    } catch (err) {
      console.error(err);
    }
  };

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6f9] dark:bg-[#0b0f19]">
        <div className="flex flex-col items-center space-y-3">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent" />
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Sincronizando Escrituração & Tesouraria...
          </p>
        </div>
      </div>
    );
  }

  if (!session) return null;

  const teto = fiscal?.tetoStatus;

  const buildWeeklyDigestWhatsApp = () => {
    const wd = cashflow?.weeklyDigest;
    if (!wd) return "https://wa.me/";
    const text = encodeURIComponent(
      [
        `*BOLETIM DE TESOURARIA — MEI FÁCIL ERP*`,
        ``,
        `• Receita Realizada (Mês): R$ ${wd.receivedMonth.toFixed(2)}`,
        `• Carteira a Receber: R$ ${wd.toCollectTotal.toFixed(2)} (${wd.toCollectClientsCount} título(s))`,
        `• Liquidez Projetada p/ Dia 20 (DAS): R$ ${wd.projectedDay20.toFixed(2)}`,
        `• Execução do Limite Anual SIMEI: ${wd.tetoUsedPercentage.toFixed(1)}%`,
        `• Prazo p/ Vencimento DAS: ${wd.daysUntilDas} dia(s)`,
      ].join("\n")
    );
    return `https://wa.me/?text=${text}`;
  };

  return (
    <Layout>
      <div className="space-y-6">
        <TransactionModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => fetchDashboardData(projectionDays)}
        />

        {/* EXECUTIVE ERP HEADER */}
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>
                Exercício Fiscal {fiscal?.targetYear || new Date().getFullYear()}
              </span>
              {fiscal?.user?.cpfCnpj && (
                <>
                  <span>•</span>
                  <span className="font-mono">{formatCpfCnpj(fiscal.user.cpfCnpj)}</span>
                </>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Painel Executivo de Tesouraria e Conformidade Fiscal
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Titular: <strong className="text-slate-700 dark:text-slate-200">{session.user.name || "Contribuinte SIMEI"}</strong> — Posição consolidada de disponibilidade, exigibilidades e margem regulatória.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center space-x-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg text-white bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Lançamento Contábil</span>
            </button>

            <Link
              href="/receipts"
              className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 transition-colors"
            >
              <QrCode className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Emitir Cobrança Pix</span>
            </Link>

            <Link
              href="/transactions"
              className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 transition-colors"
            >
              <Upload className="w-3.5 h-3.5 text-slate-500" />
              <span>Conciliar OFX / CSV</span>
            </Link>
          </div>
        </div>

        {/* ALERTAS OPERACIONAIS E REGULATÓRIOS */}
        {cashflow?.actionableAlerts && cashflow.actionableAlerts.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cashflow.actionableAlerts.map((alert) => (
              <div
                key={alert.id}
                className={`p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-l-4 flex flex-col justify-between gap-3 shadow-xs ${
                  alert.severity === "CRITICAL"
                    ? "border-l-rose-600"
                    : alert.severity === "WARNING"
                    ? "border-l-amber-500"
                    : "border-l-blue-600"
                }`}
              >
                <div className="flex items-start space-x-3">
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      alert.severity === "CRITICAL"
                        ? "text-rose-600"
                        : alert.severity === "WARNING"
                        ? "text-amber-500"
                        : "text-blue-600"
                    }`}
                  />
                  <div>
                    <h3 className="font-bold text-xs uppercase tracking-wide text-slate-900 dark:text-white">
                      {alert.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      {alert.description}
                    </p>
                  </div>
                </div>
                <div className="flex justify-end">
                  <Link
                    href={alert.actionHref}
                    className="px-3 py-1.5 rounded-md text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition-colors"
                  >
                    {alert.actionLabel} →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* SEÇÃO 1: LIQUIDEZ IMEDIATA & PROJEÇÃO DE TESOURARIA (30 / 60 / 90 DIAS) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Liquidez Disponível & Pró-Labore */}
          <div className="lg:col-span-5 p-6 rounded-xl bg-[#0f172a] text-white border border-slate-800 shadow-xs flex flex-col justify-between space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Disponibilidade Líquida Operacional
                </span>
                <Wallet className="w-4 h-4 text-blue-400" />
              </div>
              <p className="text-xs text-slate-400 pt-1">
                Margem Livre para Desembolso Hoje (Safe-to-Spend)
              </p>
              <p className="text-3xl font-mono font-bold text-white tracking-tight tabular-nums">
                R${" "}
                {(cashflow?.safeToSpendToday || 0).toLocaleString("pt-BR", {
                  minimumFractionDigits: 2,
                })}
              </p>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Deduzida a provisão tributária do DAS (R$ {(cashflow?.dasReserve || 86.05).toFixed(2)}), exigibilidades de curto prazo (15d) e reserva técnica de 15%.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-800 text-xs">
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">
                  Saldo Contábil em Caixa
                </span>
                <strong className="text-white text-sm font-mono font-bold mt-0.5 block tabular-nums">
                  R$ {(cashflow?.currentBalance || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </strong>
              </div>
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">
                  Pró-Labore Sugerido (80%)
                </span>
                <strong className="text-emerald-400 text-sm font-mono font-bold mt-0.5 block tabular-nums">
                  R$ {(cashflow?.suggestedProLabore || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </strong>
              </div>
            </div>
          </div>

          {/* Projeção de Fluxo de Caixa */}
          <div className="lg:col-span-7 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Projeção de Fluxo de Caixa ({projectionDays} Dias)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Cenário prospectivo considerando carteira a receber e obrigações fiscais SIMEI.
                </p>
              </div>

              <div className="flex items-center space-x-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg self-start">
                {([30, 60, 90] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => handleProjectionChange(d)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                      projectionDays === d
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    {d} Dias
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Recebíveis & Entradas
                </span>
                <p className="text-lg font-mono font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                  + R$ {(cashflow?.projectedIncome || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </p>
                <span className="text-[11px] text-slate-400">Títulos + receitas previstas</span>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Desembolsos & Tributos
                </span>
                <p className="text-lg font-mono font-bold text-rose-700 dark:text-rose-400 mt-1 tabular-nums">
                  - R$ {(cashflow?.projectedExpenses || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </p>
                <span className="text-[11px] text-slate-400">Custos + provisão DAS</span>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Posição Projetada ({projectionDays}d)
                </span>
                <p
                  className={`text-lg font-mono font-bold mt-1 tabular-nums ${
                    (cashflow?.projectedBalance || 0) >= 0
                      ? "text-slate-900 dark:text-white"
                      : "text-rose-600"
                  }`}
                >
                  R$ {(cashflow?.projectedBalance || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </p>
                <span className="text-[11px] text-slate-400 font-mono">
                  Posição Dia 20: R$ {(cashflow?.projectedBalanceDay20 || 0).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <span className="text-slate-600 dark:text-slate-400">
                Carteira de Recebíveis:{" "}
                <strong className="font-mono text-slate-900 dark:text-white">
                  R${" "}
                  {((cashflow?.overdueReceivablesTotal || 0) + (cashflow?.upcomingReceivablesTotal || 0)).toLocaleString(
                    "pt-BR",
                    { minimumFractionDigits: 2 }
                  )}
                </strong>{" "}
                ({cashflow?.overdueClientsCount || 0} título(s) vencido(s))
              </span>
              <div className="flex items-center space-x-4">
                <a
                  href={buildWeeklyDigestWhatsApp()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-1 font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-600"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Exportar Boletim WhatsApp</span>
                </a>
                <Link
                  href="/receipts"
                  className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Gerenciar Recebíveis →
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* CHECKLIST DE IMPLANTAÇÃO CONTÁBIL */}
        {activation && !activation.isFullyActivated && (
          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Parametrização Inicial ({activation.activationScore}% concluída)
                </span>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Etapas de Implantação da Escrituração MEI
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold self-start sm:self-auto"
              >
                + Efetuar Lançamento ({activation.txCount}/3)
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {activation.steps.map((st: any) => (
                <div
                  key={st.id}
                  className={`p-3 rounded-lg border text-xs flex items-center space-x-2 ${
                    st.done
                      ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300"
                      : "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {st.done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                  <span className="font-medium leading-snug">{st.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* INDICADORES CONTÁBEIS E FISCAIS DO EXERCÍCIO */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Receita Bruta Acumulada
              </span>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-mono font-bold text-slate-900 dark:text-white tabular-nums">
              R$ {fiscal?.irpfResult.totalRevenue.toLocaleString("pt-BR", { minimumFractionDigits: 2 }) || "0,00"}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
              Base de cálculo DASN-SIMEI
            </p>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Despesas Operacionais PJ
              </span>
              <TrendingDown className="w-4 h-4 text-rose-600" />
            </div>
            <p className="text-2xl font-mono font-bold text-slate-900 dark:text-white tabular-nums">
              R$ {fiscal?.irpfResult.totalExpenses.toLocaleString("pt-BR", { minimumFractionDigits: 2 }) || "0,00"}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
              Exclui retiradas pessoais (PF)
            </p>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Parcela Isenta IRPF
              </span>
              <ShieldCheck className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-2xl font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
              R$ {fiscal?.irpfResult.exemptProfit.toLocaleString("pt-BR", { minimumFractionDigits: 2 }) || "0,00"}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
              Presunção legal (LC 123/2006, Art. 14)
            </p>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider">
                  Guia DAS-SIMEI Vigente
                </span>
                <Landmark className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              </div>
              <div className="flex items-baseline justify-between">
                <p className="text-2xl font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                  R$ {fiscal?.currentDasAmount.toFixed(2)}
                </p>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                    fiscal?.currentDasStatus === "PAID"
                      ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                      : new Date().getDate() > 20
                      ? "bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800"
                      : "bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800"
                  }`}
                >
                  {fiscal?.currentDasStatus === "PAID"
                    ? "Liquidado"
                    : new Date().getDate() > 20
                    ? "Vencido"
                    : "Em Aberto"}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 mt-3 flex items-center gap-2">
              <Link
                href="/fiscal"
                className="flex-1 py-1.5 px-3 rounded-md text-xs font-semibold text-center bg-slate-900 dark:bg-blue-600 hover:opacity-90 text-white"
              >
                Baixar / Quitar
              </Link>
              <a
                href="https://www8.receita.fazenda.gov.br/SimplesNacional/Aplicacoes/ATSPO/pgmei.app/Identificacao"
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 px-2.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 text-xs font-semibold flex items-center space-x-1 border border-slate-200 dark:border-slate-700"
              >
                <span>PGMEI</span>
                <ArrowUpRight className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>

        {/* CONTROLE DE LIMITE REGULATÓRIO ANUAL (SIMEI R$ 81.000,00) */}
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Monitoramento de Limite Regulatório SIMEI
                </h2>
                {teto?.isProportional && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                    Proporcional ({teto.monthsActive} meses)
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Acompanhamento de receita bruta acumulada frente ao teto de enquadramento da Receita Federal.
              </p>
            </div>

            <div className="flex items-center space-x-6 text-xs">
              <div>
                <span className="text-slate-400 uppercase font-semibold block text-[10px]">
                  Receita Acumulada
                </span>
                <strong className="font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  R$ {teto?.grossRevenueYear.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 uppercase font-semibold block text-[10px]">
                  Margem Disponível
                </span>
                <strong className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  R$ {teto?.remainingAmount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 uppercase font-semibold block text-[10px]">
                  Teto Aplicável
                </span>
                <strong className="font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  R$ {teto?.annualLimit.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </strong>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-slate-500">Índice de Utilização do Teto Anual</span>
              <span
                className={`font-mono font-bold ${
                  teto && teto.usedPercentage >= 80
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-blue-600 dark:text-blue-400"
                }`}
              >
                {teto?.usedPercentage.toFixed(2)}%
              </span>
            </div>

            <div className="h-3 w-full bg-slate-100 dark:bg-slate-800 rounded overflow-hidden border border-slate-200 dark:border-slate-700">
              <div
                className={`h-full transition-all duration-700 ${
                  teto && teto.usedPercentage >= 100
                    ? "bg-rose-600"
                    : teto && teto.usedPercentage >= 80
                    ? "bg-amber-500"
                    : "bg-blue-600"
                }`}
                style={{ width: `${Math.min(100, teto?.usedPercentage || 0)}%` }}
              />
            </div>
          </div>
        </div>

        {/* GRÁFICO CORPORATIVO DE FATURAMENTO */}
        {teto && (
          <FaturamentoChart
            annualLimit={teto.annualLimit}
            grossRevenueYear={teto.grossRevenueYear}
          />
        )}

        {/* TABELA DE ESCRITURAÇÃO RECENTE (LIVRO CAIXA) */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                Últimos Lançamentos Escriturados
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Movimentações recentes com classificação de centro de custo (PJ vs PF)
              </p>
            </div>
            <Link
              href="/transactions"
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center space-x-1"
            >
              <span>Livro Caixa Completo</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="p-10 text-center text-slate-500 dark:text-slate-400">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nenhum lançamento escriturado no período.
              </p>
              <button
                onClick={() => setIsModalOpen(true)}
                className="mt-2 inline-flex items-center text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                + Registrar primeiro lançamento contábil
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Data</th>
                    <th className="py-3 px-4">Histórico / Descrição</th>
                    <th className="py-3 px-4">Centro de Custo</th>
                    <th className="py-3 px-4">Natureza Fiscal</th>
                    <th className="py-3 px-4 text-right">Valor (R$)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  {recentTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {new Date(tx.date).toLocaleDateString("pt-BR")}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                        {tx.description}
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
                            ? "Receita PJ"
                            : tx.isPersonal
                            ? "Retirada PF"
                            : "Operacional PJ"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                        {tx.businessSector === "COMMERCE" ? "Comércio (ICMS)" : "Serviços (ISS)"}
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
