"use client";

import { useEffect, useState } from "react";
import Layout from "@/components/Layout";
import { PlanUpgradeCard } from "@/components/PlanUpgradeCard";
import { CreditCard, ShieldCheck, BarChart3, Target, Users, Zap } from "lucide-react";

export default function PlansPage() {
  const [metrics, setMetrics] = useState<any>(null);

  useEffect(() => {
    fetch("/api/metrics")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setMetrics(d))
      .catch(() => null);
  }, []);

  const fm = metrics?.funnelMetrics;

  return (
    <Layout>
      <div className="space-y-6 max-w-6xl mx-auto">
        {/* CABEÇALHO CORPORATIVO */}
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <CreditCard className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Licenciamento Operacional & Planos Corporativos
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
              Habilite módulos de escrituração contábil ilimitada, conciliação bancária OFX/CSV, projeção de fluxo de caixa e dossiê para instituições financeiras.
            </p>
          </div>

          <div className="flex items-center space-x-2 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Liquidação via Pix Direto ou Cartão</span>
          </div>
        </div>

        {/* PLANOS E CHECKOUT */}
        <PlanUpgradeCard />

        {/* INDICADORES DE ATIVAÇÃO E CONVERSÃO */}
        {fm && (
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <div className="flex items-center space-x-2">
                  <BarChart3 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    Métricas de Implantação e Licenciamento
                  </h2>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Indicadores operacionais de ativação cadastral, escrituração e receita recorrente.
                </p>
              </div>
              <span className="px-3 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono font-bold border border-slate-200 dark:border-slate-700">
                MRR Consolidado: R$ {fm.mrr.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-500">
                  <span>Credenciamento CNPJ</span>
                  <Users className="w-3.5 h-3.5 text-blue-600" />
                </div>
                <p className="text-2xl font-mono font-bold text-slate-900 dark:text-white">
                  {fm.cnpjConfirmedRate}%
                </p>
                <p className="text-[11px] text-slate-400">
                  Referência: {fm.targets.onboardingRate}% ({fm.cnpjConfirmed}/{fm.totalSignups} contas)
                </p>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-500">
                  <span>Implantação (3+ Reg.)</span>
                  <Zap className="w-3.5 h-3.5 text-emerald-600" />
                </div>
                <p className="text-2xl font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  {fm.day1ThreeTxRate}%
                </p>
                <p className="text-[11px] text-slate-400">
                  Referência: {fm.targets.day1ThreeTxRate}% ({fm.day1ThreeTxUsers} ativos)
                </p>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-500">
                  <span>Taxa de Licenciamento</span>
                  <Target className="w-3.5 h-3.5 text-blue-600" />
                </div>
                <p className="text-2xl font-mono font-bold text-slate-900 dark:text-white">
                  {fm.conversionRate}%
                </p>
                <p className="text-[11px] text-slate-400">
                  Referência: 10%–15% ({fm.proSubscribers} licenças)
                </p>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-500">
                  <span>Ticket Médio (ARPU)</span>
                  <CreditCard className="w-3.5 h-3.5 text-slate-500" />
                </div>
                <p className="text-2xl font-mono font-bold text-slate-900 dark:text-white">
                  R$ {fm.arpu.toFixed(2).replace(".", ",")}
                </p>
                <p className="text-[11px] text-slate-400">
                  Retenção alvo &gt; {100 - fm.targets.maxMonthlyChurn}%
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
