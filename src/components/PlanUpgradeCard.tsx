"use client";

import { useEffect, useState } from "react";
import { initMercadoPago, Payment } from "@mercadopago/sdk-react";
import { generatePixCopyPaste } from "@/lib/pix";
import { SUBSCRIPTION_PIX_RECEIVER, PLAN_PRICES } from "@/lib/plans";
import {
  Check,
  Zap,
  Crown,
  QrCode,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Copy,
  Clock,
  Landmark,
  MessageCircle,
  CreditCard,
  Lock,
} from "lucide-react";

interface PlanUpgradeCardProps {
  onSuccess?: () => void;
}

export function PlanUpgradeCard({ onSuccess }: PlanUpgradeCardProps) {
  const [loading, setLoading] = useState(true);
  const [subData, setSubData] = useState<{
    plan: string;
    planExpiresAt: string | null;
    payments: any[];
  } | null>(null);
  const [showCheckout, setShowCheckout] = useState(false);
  const [checkoutTab, setCheckoutTab] = useState<"DIRECT_PIX" | "CARD">("DIRECT_PIX");
  const [selectedPlanName, setSelectedPlanName] = useState<"PRO" | "PREMIUM">("PRO");
  const [selectedPlanAmount, setSelectedPlanAmount] = useState<number>(PLAN_PRICES.PRO);
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "ANNUAL">("ANNUAL");
  const [pixData, setPixData] = useState<{
    qrCode: string;
    qrCodeBase64?: string;
    ticketUrl?: string;
  } | null>(null);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [copiedPix, setCopiedPix] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const publicKey =
    process.env.NEXT_PUBLIC_MERCADO_PAGO_PUBLIC_KEY ||
    "TEST-8e54d550-93a7-47bc-a5e2-e1d5d14ff0e2";

  useEffect(() => {
    initMercadoPago(publicKey, { locale: "pt-BR" });
    fetchSubscription();
  }, [publicKey]);

  const fetchSubscription = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/user/subscription");
      if (res.ok) {
        const data = await res.json();
        setSubData(data);
      }
    } catch (err) {
      console.error("Erro ao carregar dados da assinatura:", err);
    } finally {
      setLoading(false);
    }
  };

  // Gera o BR Code Pix Oficial para o CPF 03207834566 (Caixa Econômica - Ramon Santos Cerqueira)
  const directPixPayload = generatePixCopyPaste({
    pixKey: SUBSCRIPTION_PIX_RECEIVER.pixKey,
    merchantName: SUBSCRIPTION_PIX_RECEIVER.beneficiaryName,
    merchantCity: SUBSCRIPTION_PIX_RECEIVER.city,
    amount: selectedPlanAmount,
    txid: `MEIFACIL${selectedPlanName}${billingCycle === "ANNUAL" ? "365" : "30"}`,
    description: `ASSINATURA ${selectedPlanName} MEI FACIL`,
  });

  const handleCopyPix = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedPix(true);
    setTimeout(() => setCopiedPix(false), 3000);
  };

  const handleCopyRawKey = () => {
    navigator.clipboard.writeText(SUBSCRIPTION_PIX_RECEIVER.pixKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 3000);
  };

  const openCheckoutForPlan = (plan: "PRO" | "PREMIUM") => {
    setSelectedPlanName(plan);
    if (plan === "PRO") {
      setSelectedPlanAmount(
        billingCycle === "MONTHLY" ? PLAN_PRICES.PRO : PLAN_PRICES.PRO_ANNUAL
      );
    } else {
      setSelectedPlanAmount(
        billingCycle === "MONTHLY" ? PLAN_PRICES.PREMIUM : PLAN_PRICES.PREMIUM_ANNUAL
      );
    }
    setCheckoutTab("DIRECT_PIX");
    setShowCheckout(true);
  };

  const initialization = {
    amount: selectedPlanAmount,
    preferenceId: undefined,
  };

  const customization: any = {
    paymentMethods: {
      ticket: "all",
      bankTransfer: "all",
      creditCard: "all",
      maxInstallments: 12,
    },
    visual: {
      style: {
        theme: "default",
      },
    },
  };

  const onSubmit = async ({ formData }: any) => {
    setErrorMessage(null);
    try {
      const response = await fetch("/api/checkout/process-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formData }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Erro ao processar pagamento.");
      }

      if (result.status === "approved") {
        setPaymentSuccess(true);
        fetchSubscription();
        if (onSuccess) onSuccess();
      } else if (result.point_of_interaction?.transaction_data) {
        const tx = result.point_of_interaction.transaction_data;
        setPixData({
          qrCode: tx.qr_code,
          qrCodeBase64: tx.qr_code_base64,
          ticketUrl: tx.ticket_url,
        });
      } else {
        setErrorMessage("Pagamento enviado, aguardando confirmação da operadora.");
      }
    } catch (error: any) {
      console.error("Erro ao finalizar pagamento:", error);
      setErrorMessage(error.message || "Não foi possível concluir o pagamento.");
    }
  };

  const onError = (error: any) => {
    console.error("Erro no Brick do Mercado Pago:", error);
    setErrorMessage(
      "Erro ao carregar o formulário de Cartão. Utilize a aba Pix Direto para liberação rápida."
    );
  };

  const onReady = () => {};

  if (loading) {
    return (
      <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-4 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  const isProActive = subData?.plan === "PRO" || subData?.plan === "PREMIUM";

  return (
    <div className="space-y-6">
      {/* STATUS DA ASSINATURA ATUAL */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shadow-lg border border-indigo-900/50 flex flex-col md:flex-row md:items-center justify-between gap-4 relative overflow-hidden">
        <div className="space-y-1 z-10">
          <div className="flex items-center space-x-2">
            <span
              className={`px-3 py-1 rounded-full text-xs font-black tracking-wider uppercase flex items-center space-x-1.5 ${
                isProActive
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
              }`}
            >
              <Crown className="w-3.5 h-3.5" />
              <span>
                Plano Atual:{" "}
                {subData?.plan === "PREMIUM"
                  ? "PREMIUM AUTOMATIZADO"
                  : subData?.plan === "PRO"
                  ? "PRO COPILOTO MEI"
                  : "DEGUSTAÇÃO (LIMITADO A 7 LANÇAMENTOS)"}
              </span>
            </span>
          </div>
          <h2 className="text-xl font-extrabold text-white">
            {isProActive
              ? "Sua conta possui acesso total desbloqueado!"
              : "Seu plano atual é apenas de teste (7 lançamentos e 1 recibo)"}
          </h2>
          <p className="text-xs text-slate-300">
            {isProActive && subData?.planExpiresAt
              ? `Assinatura válida até ${new Date(subData.planExpiresAt).toLocaleDateString("pt-BR")}`
              : "Desbloqueie cobrança Pix no WhatsApp, fluxo projetado 90 dias, conciliação OFX e recibos ilimitados."}
          </p>
        </div>

        {!isProActive && !showCheckout && (
          <button
            onClick={() => openCheckoutForPlan("PRO")}
            className="z-10 py-3.5 px-6 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-black text-sm shadow-lg shadow-emerald-500/25 active:scale-95 transition-all flex items-center justify-center space-x-2 shrink-0"
          >
            <Zap className="w-4 h-4 fill-current" />
            <span>Liberar Acesso PRO via Pix</span>
          </button>
        )}
      </div>

      {/* TABELA DE PREÇOS OTIMIZADA PARA RENTABILIDADE (QUANDO NÃO ESTÁ NO CHECKOUT) */}
      {!showCheckout && !isProActive && (
        <div className="space-y-5">
          {/* Seletor Mensal vs Anual (Padrão: Anual para maximizar caixa imediato) */}
          <div className="flex items-center justify-center space-x-2">
            <button
              type="button"
              onClick={() => setBillingCycle("MONTHLY")}
              className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all ${
                billingCycle === "MONTHLY"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              Plano Mensal
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("ANNUAL")}
              className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center space-x-1.5 ${
                billingCycle === "ANNUAL"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-500/20"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              <span>Plano Anual no Pix (38% de Desconto — Recomendado ⚡)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* PLANO GRATUITO (DEGUSTAÇÃO ESTRITA) */}
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 flex flex-col justify-between opacity-85">
              <div className="space-y-4">
                <div>
                  <span className="text-xs font-bold text-rose-500 uppercase tracking-wider">
                    Apenas Degustação
                  </span>
                  <h3 className="text-2xl font-black text-slate-900 dark:text-white">Grátis</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Para conhecer a tela do sistema antes de assinar.
                  </p>
                </div>
                <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Trava em <strong>7 lançamentos</strong> no mês</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Apenas <strong>1 recibo</strong> de teste</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Máximo de <strong>3 clientes</strong></span>
                  </li>
                  <li className="flex items-center space-x-2 text-slate-400 line-through">
                    <Lock className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>Sem importação de extrato OFX/CSV</span>
                  </li>
                  <li className="flex items-center space-x-2 text-slate-400 line-through">
                    <Lock className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>Sem cobrança ilimitada via Pix WhatsApp</span>
                  </li>
                  <li className="flex items-center space-x-2 text-slate-400 line-through">
                    <Lock className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>Sem Dossiê Contábil p/ Bancos</span>
                  </li>
                </ul>
              </div>
              <span className="block text-center py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-500">
                Modo Teste Atual
              </span>
            </div>

            {/* PLANO PRO (CARRO-CHEFE DE CONVERSÃO) */}
            <div className="p-6 rounded-3xl bg-gradient-to-b from-indigo-50/70 to-purple-50/70 dark:from-indigo-950/30 dark:to-purple-950/30 border-2 border-indigo-500 dark:border-indigo-400 relative space-y-4 shadow-xl flex flex-col justify-between">
              <span className="absolute -top-3 right-6 px-3 py-0.5 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-[10px] font-black uppercase tracking-wider shadow-md">
                Mais Vendido • Melhor Custo-Benefício
              </span>
              <div className="space-y-4">
                <div>
                  <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                    Copiloto PRO MEI
                  </span>
                  {billingCycle === "ANNUAL" ? (
                    <div>
                      <div className="flex items-baseline space-x-2">
                        <h3 className="text-3xl font-black text-slate-900 dark:text-white">
                          R$ 24,75
                        </h3>
                        <span className="text-xs font-bold text-slate-500">/mês</span>
                      </div>
                      <p className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
                        R$ 297,00 à vista no Pix (Economia de R$ 181,80/ano)
                      </p>
                    </div>
                  ) : (
                    <div>
                      <h3 className="text-3xl font-black text-slate-900 dark:text-white">
                        R$ 39,90 <span className="text-xs font-semibold text-slate-500">/mês</span>
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Renovação mensal sem fidelidade
                      </p>
                    </div>
                  )}
                </div>

                <ul className="space-y-2.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span className="font-bold">Lançamentos, Clientes e Recibos Ilimitados</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span><strong>Cobrança Pix Copia e Cola</strong> + Disparo WhatsApp</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span>Fluxo de Caixa Projetado <strong>30 / 60 / 90 dias</strong></span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span><strong>Importação de Extrato Bancário OFX/CSV</strong></span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span>Separação Conta Pessoal (PF) x Negócio (PJ)</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span>Cálculo de Lucro Isento IRPF & DASN-SIMEI</span>
                  </li>
                </ul>
              </div>

              <button
                onClick={() => openCheckoutForPlan("PRO")}
                className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-black text-sm shadow-lg shadow-indigo-500/25 active:scale-95 transition-all flex items-center justify-center space-x-2"
              >
                <span>
                  {billingCycle === "ANNUAL"
                    ? "Assinar PRO Anual (R$ 297 no Pix)"
                    : "Assinar PRO Mensal (R$ 39,90)"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* PLANO PREMIUM (TICKET ALTO) */}
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border-2 border-purple-500/40 dark:border-purple-500/30 space-y-4 flex flex-col justify-between">
              <div className="space-y-4">
                <div>
                  <span className="text-xs font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider">
                    VIP & Blindagem Fiscal
                  </span>
                  {billingCycle === "ANNUAL" ? (
                    <div>
                      <div className="flex items-baseline space-x-2">
                        <h3 className="text-3xl font-black text-slate-900 dark:text-white">
                          R$ 41,40
                        </h3>
                        <span className="text-xs font-bold text-slate-500">/mês</span>
                      </div>
                      <p className="text-xs font-extrabold text-purple-600 dark:text-purple-400 mt-0.5">
                        R$ 497,00 à vista no Pix (Economia de R$ 341,80/ano)
                      </p>
                    </div>
                  ) : (
                    <div>
                      <h3 className="text-3xl font-black text-slate-900 dark:text-white">
                        R$ 69,90 <span className="text-xs font-semibold text-slate-500">/mês</span>
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Para MEIs que emitem nota PJ e buscam crédito
                      </p>
                    </div>
                  )}
                </div>

                <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-purple-500 shrink-0" />
                    <span className="font-bold">Tudo do Plano PRO incluso</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-purple-500 shrink-0" />
                    <span><strong>Dossiê Contábil PDF</strong> p/ Bancos e Crédito</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-purple-500 shrink-0" />
                    <span>Simulador de Desenquadramento + Contador Convidado</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-purple-500 shrink-0" />
                    <span>Conector Configurável <strong>NFS-e Nacional (ADN)</strong></span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-purple-500 shrink-0" />
                    <span>Atendimento VIP Prioritário via WhatsApp</span>
                  </li>
                </ul>
              </div>

              <button
                onClick={() => openCheckoutForPlan("PREMIUM")}
                className="w-full py-3.5 px-6 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-black text-sm hover:opacity-90 transition-all flex items-center justify-center space-x-2"
              >
                <span>
                  {billingCycle === "ANNUAL"
                    ? "Assinar PREMIUM Anual (R$ 497)"
                    : "Assinar PREMIUM Mensal (R$ 69,90)"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TELA DE CHECKOUT: ABA 1 = PIX DIRETO CAIXA ECONÔMICA (0% TAXA) | ABA 2 = CARTÃO MERCADO PAGO */}
      {showCheckout && !paymentSuccess && !pixData && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border-2 border-indigo-500/50 shadow-2xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 gap-3">
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Checkout Oficial — Plano {selectedPlanName} ({billingCycle === "ANNUAL" ? "Anual 12 Meses" : "Mensal 30 Dias"})
              </span>
              <h3 className="text-xl font-black text-slate-900 dark:text-white flex items-center space-x-2 mt-0.5">
                <span>Valor Total: R$ {selectedPlanAmount.toFixed(2).replace(".", ",")}</span>
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCheckoutTab("DIRECT_PIX")}
                className={`px-4 py-2 rounded-xl text-xs font-black flex items-center space-x-1.5 transition-all ${
                  checkoutTab === "DIRECT_PIX"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                <QrCode className="w-4 h-4" />
                <span>Pix Direto (Caixa Econômica)</span>
              </button>

              <button
                type="button"
                onClick={() => setCheckoutTab("CARD")}
                className={`px-4 py-2 rounded-xl text-xs font-black flex items-center space-x-1.5 transition-all ${
                  checkoutTab === "CARD"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                <CreditCard className="w-4 h-4" />
                <span>Cartão de Crédito</span>
              </button>

              <button
                onClick={() => setShowCheckout(false)}
                className="px-3 py-2 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold"
              >
                Voltar
              </button>
            </div>
          </div>

          {checkoutTab === "DIRECT_PIX" ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              {/* Dados Bancários Oficiais Caixa Econômica */}
              <div className="lg:col-span-6 p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-4">
                <div className="flex items-center space-x-3">
                  <div className="p-3 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400">
                    <Landmark className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      Transferência Pix Direta
                    </span>
                    <h4 className="text-base font-black text-slate-900 dark:text-white">
                      {SUBSCRIPTION_PIX_RECEIVER.bankName}
                    </h4>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Favorecido:</span>
                    <strong className="text-slate-900 dark:text-white font-black">
                      {SUBSCRIPTION_PIX_RECEIVER.beneficiaryName}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Instituição:</span>
                    <strong className="text-slate-900 dark:text-white font-bold">
                      {SUBSCRIPTION_PIX_RECEIVER.bankName}
                    </strong>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Chave Pix (CPF):</span>
                    <div className="flex items-center space-x-2">
                      <strong className="font-mono text-sm text-indigo-600 dark:text-indigo-400">
                        {SUBSCRIPTION_PIX_RECEIVER.pixKey}
                      </strong>
                      <button
                        type="button"
                        onClick={handleCopyRawKey}
                        className="px-2 py-1 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-bold text-[10px]"
                      >
                        {copiedKey ? "✓ Copiada" : "Copiar CPF"}
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-slate-500">Valor Exato a Transferir:</span>
                    <strong className="text-base font-black text-emerald-600 dark:text-emerald-400">
                      R$ {selectedPlanAmount.toFixed(2).replace(".", ",")}
                    </strong>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  📌 <strong>Como funciona:</strong> Copie o código Pix Copia e Cola ao lado (já vem com o valor de{" "}
                  <strong>R$ {selectedPlanAmount.toFixed(2).replace(".", ",")}</strong> preenchido) ou transfira usando a chave CPF{" "}
                  <strong>{SUBSCRIPTION_PIX_RECEIVER.pixKey}</strong> na Caixa Econômica Federal.
                </p>
              </div>

              {/* Código Pix Copia e Cola (BR Code Padrão Banco Central) */}
              <div className="lg:col-span-6 space-y-4">
                <div className="space-y-2">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    1. Pix Copia e Cola (Com valor de R$ {selectedPlanAmount.toFixed(2).replace(".", ",")} já preenchido)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      readOnly
                      value={directPixPayload}
                      className="w-full px-3.5 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 font-mono truncate"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopyPix(directPixPayload)}
                      className="py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center space-x-1.5 shrink-0 shadow-md shadow-emerald-500/20 active:scale-95 transition-all"
                    >
                      {copiedPix ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      <span>{copiedPix ? "Pix Copiado!" : "Copiar Pix"}</span>
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 space-y-3">
                  <p className="text-xs font-bold text-indigo-950 dark:text-indigo-200">
                    2. Já realizou o Pix para Ramon Santos Cerqueira?
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Clique abaixo para enviar o comprovante pelo WhatsApp e liberar seu acesso{" "}
                    <strong>{selectedPlanName}</strong> imediatamente:
                  </p>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `Olá Ramon! Acabei de realizar o Pix de R$ ${selectedPlanAmount
                        .toFixed(2)
                        .replace(".", ",")} para a chave CPF ${
                        SUBSCRIPTION_PIX_RECEIVER.pixKey
                      } (Caixa Econômica) referente à assinatura do Plano ${selectedPlanName} (${
                        billingCycle === "ANNUAL" ? "Anual" : "Mensal"
                      }) do MEI Fácil. Segue o comprovante para liberação:`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center justify-center space-x-2 shadow-md"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Enviar Comprovante Pix & Ativar Plano Agora</span>
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {errorMessage && (
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="checkout-brick-container">
                <Payment
                  initialization={initialization}
                  customization={customization}
                  onSubmit={onSubmit}
                  onReady={onReady}
                  onError={onError}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUCESSO DO PAGAMENTO */}
      {paymentSuccess && (
        <div className="p-8 rounded-3xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-4">
          <div className="inline-flex p-4 rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h3 className="text-2xl font-black text-slate-900 dark:text-white">
            Pagamento Aprovado!
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            Parabéns! Sua conta agora é <strong>{selectedPlanName} MEI Fácil</strong>. Todos os recursos ilimitados já estão disponíveis.
          </p>
          <button
            onClick={() => {
              setPaymentSuccess(false);
              setShowCheckout(false);
            }}
            className="py-3 px-8 rounded-xl bg-emerald-600 text-white font-bold text-sm shadow-md hover:bg-emerald-500 active:scale-95 transition-all"
          >
            Acessar Recursos Desbloqueados
          </button>
        </div>
      )}

      {/* PIX QR CODE MERCADO PAGO (FALLBACK) */}
      {pixData && !paymentSuccess && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl text-center space-y-6">
          <div className="space-y-1">
            <div className="inline-flex p-3 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 mb-2">
              <QrCode className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white">
              Pague com Pix para Ativar Agora
            </h3>
          </div>

          <div className="space-y-2 max-w-md mx-auto">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Chave Pix Copia e Cola
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={pixData.qrCode}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 font-mono truncate"
              />
              <button
                onClick={() => handleCopyPix(pixData.qrCode)}
                className="py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center space-x-1 shrink-0 active:scale-95 transition-all"
              >
                {copiedPix ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedPix ? "Copiado!" : "Copiar"}</span>
              </button>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 text-amber-700 dark:text-amber-300 text-xs font-medium flex items-center justify-center space-x-2 max-w-md mx-auto">
            <Clock className="w-4 h-4 shrink-0" />
            <span>Assim que o pagamento for concluído, o plano será liberado.</span>
          </div>
        </div>
      )}
    </div>
  );
}
