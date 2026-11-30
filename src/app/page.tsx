"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Layout from "@/components/Layout";
import Link from "next/link";
import FaturamentoChart from "@/components/FaturamentoChart";
import TransactionModal from "@/components/TransactionModal";
import {
  TrendingUp,
  TrendingDown,
  ShieldCheck,
  Landmark,
  Plus,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  Layers,
  Wallet,
  MessageCircle,
  CheckCircle2,
  Clock,
  QrCode,
  Upload,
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
        setRecentTransactions(txJson.slice(0, 5));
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
          "A projeção avançada de fluxo de caixa para 60 e 90 dias é exclusiva para assinantes PRO e PREMIUM.\n\nDeseja liberar seu acesso via Pix agora?"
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
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-indigo-600 border-t-transparent" />
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
            Carregando seu Copiloto Financeiro MEI...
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
        `📊 *Resumo Semanal — Copiloto MEI Fácil*`,
        ``,
        `✅ *Recebido no mês:* R$ ${wd.receivedMonth.toFixed(2)}`,
        `📲 *Para cobrar:* R$ ${wd.toCollectTotal.toFixed(2)} (${wd.toCollectClientsCount} cobrança(s))`,
        `🏦 *Saldo projetado p/ dia 20 (DAS):* R$ ${wd.projectedDay20.toFixed(2)}`,
        `📈 *Uso do Teto Anual MEI:* ${wd.tetoUsedPercentage.toFixed(1)}%`,
        `🗓️ *Próximo DAS vence em:* ${wd.daysUntilDas} dia(s)`,
      ].join("\n")
    );
    return `https://wa.me/?text=${text}`;
  };

  return (
    <Layout>
      <div className="space-y-8">
        <TransactionModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => fetchDashboardData(projectionDays)}
        />

        {/* HEADER DO COPILOTO FINANCEIRO DO MEI */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden">
          <div className="space-y-1.5 z-10">
            <div className="inline-flex items-center space-x-2 text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" />
              <span>O Copiloto Financeiro do MEI • Ano Fiscal {fiscal?.targetYear || new Date().getFullYear()}</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
              Olá, {session.user.name || "Empreendedor"}!
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              Em 5 minutos por semana, saiba quanto pode gastar hoje, quem precisa cobrar por Pix e se corre risco com o DAS ou teto.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 z-10">
            <button
              onClick={() => setIsModalOpen(true)}
              className="flex-1 sm:flex-none inline-flex items-center justify-center space-x-2 px-5 py-3 text-sm font-bold rounded-xl text-white bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 hover:from-indigo-500 hover:to-purple-500 shadow-lg shadow-indigo-500/25 active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>+ Lançar Agora</span>
            </button>

            <Link
              href="/receipts"
              className="flex-1 sm:flex-none inline-flex items-center justify-center space-x-2 px-4 py-3 text-sm font-bold rounded-xl text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 transition-all"
            >
              <QrCode className="w-4 h-4" />
              <span>Cobrar c/ Pix</span>
            </Link>

            <Link
              href="/transactions"
              className="flex-1 sm:flex-none inline-flex items-center justify-center space-x-2 px-4 py-3 text-sm font-bold rounded-xl text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 border border-slate-300/60 dark:border-slate-700 transition-all"
            >
              <Upload className="w-4 h-4" />
              <span>Importar OFX</span>
            </Link>
          </div>
        </div>

        {/* 🌟 HERO PRINCIPAL: "QUANTO POSSO GASTAR HOJE?" + FLUXO DE CAIXA PROJETADO 30/60/90 DIAS */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Card 1: Quanto posso gastar hoje? (Safe-to-Spend) */}
          <div className="lg:col-span-5 p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-emerald-900 via-teal-950 to-slate-900 text-white shadow-xl border border-emerald-800/60 flex flex-col justify-between space-y-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Decisão Diária do MEI
                </span>
                <Wallet className="w-6 h-6 text-emerald-400" />
              </div>
              <h2 className="text-lg font-extrabold text-emerald-100 pt-1">
                Quanto posso gastar hoje com segurança?
              </h2>
              <p className="text-3xl sm:text-4xl font-black text-white tracking-tight">
                R${" "}
                {(cashflow?.safeToSpendToday || 0).toLocaleString("pt-BR", {
                  minimumFractionDigits: 2,
                })}
              </p>
              <p className="text-xs text-emerald-200/90 leading-relaxed">
                Já descontando a reserva obrigatória do <strong>DAS (R$ {(cashflow?.dasReserve || 86.05).toFixed(2)})</strong>, contas dos próximos 15 dias e margem de segurança de 15%.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/10 text-xs">
              <div className="p-3 rounded-2xl bg-white/10">
                <span className="text-emerald-200 block text-[11px]">Saldo Atual em Caixa</span>
                <strong className="text-white text-sm font-black">
                  R$ {(cashflow?.currentBalance || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </strong>
              </div>
              <div className="p-3 rounded-2xl bg-white/10">
                <span className="text-emerald-200 block text-[11px]">Pró-Labore Sugerido</span>
                <strong className="text-emerald-300 text-sm font-black">
                  R$ {(cashflow?.suggestedProLabore || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </strong>
              </div>
            </div>
          </div>

          {/* Card 2: Fluxo de Caixa Projetado (30 / 60 / 90 dias) */}
          <div className="lg:col-span-7 p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  Fluxo de Caixa Projetado ({projectionDays} Dias)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Previsibilidade somando caixa atual, contas a receber Pix e guias DAS futuras.
                </p>
              </div>

              <div className="flex items-center space-x-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl self-start">
                {([30, 60, 90] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => handleProjectionChange(d)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                      projectionDays === d
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    {d} dias
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/60">
                <span className="text-[11px] font-extrabold uppercase text-emerald-700 dark:text-emerald-400">
                  Entradas Previstas + Pix
                </span>
                <p className="text-xl font-black text-emerald-700 dark:text-emerald-400 mt-1">
                  + R$ {(cashflow?.projectedIncome || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </p>
                <span className="text-[10px] text-slate-500">Inclui cobranças a receber</span>
              </div>

              <div className="p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/60">
                <span className="text-[11px] font-extrabold uppercase text-rose-700 dark:text-rose-400">
                  Saídas + Imposto DAS
                </span>
                <p className="text-xl font-black text-rose-700 dark:text-rose-400 mt-1">
                  - R$ {(cashflow?.projectedExpenses || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </p>
                <span className="text-[10px] text-slate-500">Despesas + ciclos DAS</span>
              </div>

              <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900/60">
                <span className="text-[11px] font-extrabold uppercase text-indigo-700 dark:text-indigo-400">
                  Saldo Projetado ({projectionDays}d)
                </span>
                <p
                  className={`text-xl font-black mt-1 ${
                    (cashflow?.projectedBalance || 0) >= 0
                      ? "text-indigo-700 dark:text-indigo-300"
                      : "text-rose-600"
                  }`}
                >
                  R$ {(cashflow?.projectedBalance || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </p>
                <span className="text-[10px] text-slate-500">
                  Dia 20 (DAS): R$ {(cashflow?.projectedBalanceDay20 || 0).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <span className="text-slate-600 dark:text-slate-400">
                📲 <strong>Quem me deve:</strong> R${" "}
                {((cashflow?.overdueReceivablesTotal || 0) + (cashflow?.upcomingReceivablesTotal || 0)).toLocaleString(
                  "pt-BR",
                  { minimumFractionDigits: 2 }
                )}{" "}
                em aberto ({cashflow?.overdueClientsCount || 0} em atraso)
              </span>
              <div className="flex items-center space-x-3">
                <a
                  href={buildWeeklyDigestWhatsApp()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-1 font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Enviar Resumo Semanal WhatsApp</span>
                </a>
                <Link
                  href="/receipts"
                  className="font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Ver Contas a Receber →
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* 🔔 ALERTAS REALMENTE ACIONÁVEIS (CAIXA P/ DAS, CLIENTE ATRASADO, TETO, SEPARAÇÃO PF/PJ) */}
        {cashflow?.actionableAlerts && cashflow.actionableAlerts.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cashflow.actionableAlerts.map((alert) => (
              <div
                key={alert.id}
                className={`p-5 rounded-2xl border flex flex-col justify-between gap-3 ${
                  alert.severity === "CRITICAL"
                    ? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200"
                    : alert.severity === "WARNING"
                    ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200"
                    : "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200"
                }`}
              >
                <div className="flex items-start space-x-3">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-black text-sm">{alert.title}</h3>
                    <p className="text-xs opacity-90 mt-1 leading-relaxed">{alert.description}</p>
                  </div>
                </div>
                <div className="flex justify-end">
                  <Link
                    href={alert.actionHref}
                    className="px-4 py-2 rounded-xl text-xs font-black bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-all"
                  >
                    {alert.actionLabel} →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* CHECKLIST DE ATIVAÇÃO DO PRIMEIRO DIA (MÉTRICA-CHAVE: 3 LANÇAMENTOS NO DIA 1) */}
        {activation && !activation.isFullyActivated && (
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-900/60 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Guia de Ativação Rápida ({activation.activationScore}% concluído)
                </span>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Complete os 4 passos para calibrar 100% do seu Copiloto MEI
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold self-start sm:self-auto"
              >
                + Registrar Lançamento ({activation.txCount}/3)
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {activation.steps.map((st: any) => (
                <div
                  key={st.id}
                  className={`p-3.5 rounded-2xl border text-xs flex items-center space-x-2.5 ${
                    st.done
                      ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300"
                      : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {st.done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                  )}
                  <span className="font-bold leading-snug">{st.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 🚨 TERMÔMETRO DO TETO MEI (R$ 81.000,00) */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 sm:p-8 text-white shadow-2xl border border-slate-800">
          <div className="absolute top-0 right-0 -mt-10 -mr-10 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-6 relative z-10">
            <div>
              <div className="flex flex-wrap items-center gap-3 mb-2">
                <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h2 className="text-xl font-black text-white tracking-wide">Termômetro do Teto MEI</h2>
                {teto?.isProportional && (
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    Teto Proporcional ({teto.monthsActive} meses)
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-300">
                Limite oficial da Receita Federal para permanecer enquadrado como MEI.
              </p>
            </div>

            <div className="bg-white/10 backdrop-blur-md border border-white/10 px-6 py-4 rounded-2xl text-left lg:text-right">
              <span className="text-xs uppercase font-extrabold tracking-wider text-slate-300 block">
                Teto Permitido
              </span>
              <p className="text-2xl sm:text-3xl font-black text-white">
                R$ {teto?.annualLimit.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>

          <div className="space-y-3 relative z-10">
            <div className="flex justify-between text-sm font-bold">
              <span className="text-slate-200">
                Faturamento Atual:{" "}
                <strong className="text-white text-base">
                  R$ {teto?.grossRevenueYear.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </strong>
              </span>
              <span
                className={
                  teto && teto.usedPercentage >= 80
                    ? "text-amber-400 font-extrabold"
                    : "text-emerald-400 font-extrabold"
                }
              >
                {teto?.usedPercentage.toFixed(1)}% Usado
              </span>
            </div>

            <div className="h-5 w-full bg-slate-800/90 rounded-full overflow-hidden p-1 border border-slate-700/80 shadow-inner">
              <div
                className={`h-full rounded-full transition-all duration-1000 ${
                  teto && teto.usedPercentage >= 100
                    ? "bg-gradient-to-r from-rose-600 to-red-500 shadow-lg shadow-rose-500/50"
                    : teto && teto.usedPercentage >= 80
                    ? "bg-gradient-to-r from-amber-500 to-orange-400 shadow-lg shadow-amber-500/50"
                    : "bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-400 shadow-lg shadow-emerald-500/30"
                }`}
                style={{ width: `${Math.min(100, teto?.usedPercentage || 0)}%` }}
              />
            </div>

            <div className="flex justify-between text-xs font-semibold text-slate-300 pt-1">
              <span>R$ 0,00</span>
              <span className="flex items-center space-x-1">
                <span>Faltam p/ o Teto:</span>
                <strong className="text-emerald-400 text-sm">
                  R$ {teto?.remainingAmount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </strong>
              </span>
            </div>
          </div>
        </div>

        {/* 💳 CARDS DE MÉTRICAS FINANCEIRAS E FISCAIS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-all">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-3">
              <span className="text-xs font-extrabold uppercase tracking-wider">Faturamento Bruto</span>
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
            <p className="text-2xl font-black text-slate-900 dark:text-white">
              R$ {fiscal?.irpfResult.totalRevenue.toLocaleString("pt-BR", { minimumFractionDigits: 2 }) || "0,00"}
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-2 flex items-center">
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500 mr-1" />
              Total acumulado no ano
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-all">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-3">
              <span className="text-xs font-extrabold uppercase tracking-wider">Despesas do Negócio (PJ)</span>
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                <TrendingDown className="w-5 h-5" />
              </div>
            </div>
            <p className="text-2xl font-black text-slate-900 dark:text-white">
              R$ {fiscal?.irpfResult.totalExpenses.toLocaleString("pt-BR", { minimumFractionDigits: 2 }) || "0,00"}
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-2 flex items-center">
              <ArrowDownRight className="w-3.5 h-3.5 text-rose-500 mr-1" />
              Separado dos gastos pessoais PF
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-all">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-3">
              <span className="text-xs font-extrabold uppercase tracking-wider">Lucro Isento IRPF</span>
              <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <ShieldCheck className="w-5 h-5" />
              </div>
            </div>
            <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
              R$ {fiscal?.irpfResult.exemptProfit.toLocaleString("pt-BR", { minimumFractionDigits: 2 }) || "0,00"}
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-2">
              Isento de IRPF (Presunção Legal)
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-3">
                <span className="text-xs font-extrabold uppercase tracking-wider">Imposto DAS Mensal</span>
                <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
                  <Landmark className="w-5 h-5" />
                </div>
              </div>
              <div className="flex items-baseline space-x-2">
                <p className="text-2xl font-black text-slate-900 dark:text-white">
                  R$ {fiscal?.currentDasAmount.toFixed(2)}
                </p>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                    fiscal?.currentDasStatus === "PAID"
                      ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400"
                      : new Date().getDate() > 20
                      ? "bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400"
                      : "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400"
                  }`}
                >
                  {fiscal?.currentDasStatus === "PAID"
                    ? "✓ PAGO"
                    : new Date().getDate() > 20
                    ? "⚠️ EM ATRASO"
                    : "PENDENTE"}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Vencimento: Dia 20 de cada mês
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 mt-3 flex items-center gap-2">
              <Link
                href="/fiscal"
                className="flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all text-center bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
              >
                Confirmar Pagamento
              </Link>
              <a
                href="https://www8.receita.fazenda.gov.br/SimplesNacional/Aplicacoes/ATSPO/pgmei.app/Identificacao"
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 px-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 text-xs font-bold flex items-center space-x-1"
              >
                <span>PGMEI</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* 📈 GRÁFICO DE FATURAMENTO MENSAL */}
        {teto && (
          <FaturamentoChart
            annualLimit={teto.annualLimit}
            grossRevenueYear={teto.grossRevenueYear}
          />
        )}

        {/* 📋 TRANSAÇÕES RECENTES */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">Últimas Transações</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Lançamentos recentes separados entre Conta do Negócio (PJ) e Pessoal (PF)
              </p>
            </div>
            <Link
              href="/transactions"
              className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center space-x-1"
            >
              <span>Abrir Livro Caixa & OFX</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="p-12 text-center text-slate-500 dark:text-slate-400">
              <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-3">
                <Layers className="w-8 h-8 text-slate-400" />
              </div>
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Nenhuma transação cadastrada ainda.
              </p>
              <button
                onClick={() => setIsModalOpen(true)}
                className="mt-3 inline-flex items-center text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                + Adicionar primeiro lançamento
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between hover:border-indigo-300 dark:hover:border-indigo-700 transition-all"
                >
                  <div className="flex items-center space-x-4 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 font-black ${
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
                    <div className="min-w-0">
                      <div className="flex items-center space-x-2">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {tx.description}
                        </p>
                        {tx.isPersonal && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-100 text-amber-800">
                            Pessoal PF
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {new Date(tx.date).toLocaleDateString("pt-BR")} •{" "}
                        {tx.businessSector === "COMMERCE" ? "Comércio" : "Serviços"}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-base font-black shrink-0 ml-4 ${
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
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
