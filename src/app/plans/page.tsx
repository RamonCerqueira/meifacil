"use client";

import { useEffect, useState } from "react";
import Layout from "@/components/Layout";
import { PlanUpgradeCard } from "@/components/PlanUpgradeCard";
import { Crown, ShieldCheck, BarChart3, Target, Users, Zap } from "lucide-react";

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
      <div className="space-y-8 max-w-6xl mx-auto">
        {/* CABEÇALHO */}
        <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-indigo-900 via-purple-950 to-slate-900 text-white shadow-xl border border-indigo-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40">
                <Crown className="w-6 h-6" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                Planos, Assinaturas & Métricas de Conversão
              </h1>
            </div>
            <p className="text-sm text-slate-300 max-w-2xl">
              “Em 5 minutos por semana, o MEI sabe quanto pode gastar, quem precisa cobrar e se corre risco com o DAS ou teto.”
            </p>
          </div>

          <div className="flex items-center space-x-2 bg-white/10 px-4 py-2 rounded-2xl border border-white/10 text-xs font-bold text-emerald-300 shrink-0">
            <ShieldCheck className="w-4 h-4" />
            <span>Checkout Transparente Pix & Cartão</span>
          </div>
        </div>

        {/* CARD DE UPGRADE DE PLANO (GRÁTIS / PRO / PREMIUM) */}
        <PlanUpgradeCard />

        {/* PAINEL DE MÉTRICAS DE PRODUTO & FUNIL DE ASSINATURAS */}
        {fm && (
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <div className="flex items-center space-x-2">
                  <BarChart3 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  <h2 className="text-lg font-black text-slate-900 dark:text-white">
                    Métricas de Produto & Funil de Assinaturas SaaS
                  </h2>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Acompanhamento em tempo real das metas de ativação no Dia 1, retenção e conversão para Pro.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 text-xs font-black">
                MRR Estimado: R$ {fm.mrr.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>Cadastro → CNPJ Confirmado</span>
                  <Users className="w-4 h-4 text-indigo-500" />
                </div>
                <p className="text-2xl font-black text-slate-900 dark:text-white">
                  {fm.cnpjConfirmedRate}%
                </p>
                <p className="text-[11px] text-slate-400">
                  Meta inicial: {fm.targets.onboardingRate}% ({fm.cnpjConfirmed}/{fm.totalSignups} contas)
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>Ativação: 3 Lançamentos (Dia 1)</span>
                  <Zap className="w-4 h-4 text-emerald-500" />
                </div>
                <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                  {fm.day1ThreeTxRate}%
                </p>
                <p className="text-[11px] text-slate-400">
                  Meta: {fm.targets.day1ThreeTxRate}% ({fm.day1ThreeTxUsers} usuários ativos)
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>Conversão Grátis → Pro</span>
                  <Target className="w-4 h-4 text-purple-500" />
                </div>
                <p className="text-2xl font-black text-purple-600 dark:text-purple-400">
                  {fm.conversionRate}%
                </p>
                <p className="text-[11px] text-slate-400">
                  Meta: 10%–15% ({fm.proSubscribers} assinantes Pro)
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>Ticket Médio (ARPU)</span>
                  <Crown className="w-4 h-4 text-amber-500" />
                </div>
                <p className="text-2xl font-black text-slate-900 dark:text-white">
                  R$ {fm.arpu.toFixed(2).replace(".", ",")}
                </p>
                <p className="text-[11px] text-slate-400">
                  Meta de Churn &lt; {fm.targets.maxMonthlyChurn}% após 3º mês
                </p>
              </div>
            </div>

            {fm.channelBreakdown && (
              <div className="pt-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 block mb-2">
                  Origem de Aquisição dos MEIs
                </span>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(fm.channelBreakdown).map(([ch, count]) => (
                    <span
                      key={ch}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
                    >
                      {ch}: <strong>{String(count)}</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}
