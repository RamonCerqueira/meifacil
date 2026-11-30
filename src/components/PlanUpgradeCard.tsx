"use client";

import { useEffect, useState } from "react";
import { initMercadoPago, Payment } from "@mercadopago/sdk-react";
import { generatePixCopyPaste } from "@/lib/pix";
import { SUBSCRIPTION_PIX_RECEIVER, PLAN_PRICES } from "@/lib/plans";
import {
  Check,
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
      "Não foi possível carregar o módulo de cartão. Utilize a aba Pix Direto para liberação imediata."
    );
  };

  const onReady = () => {};

  if (loading) {
    return (
      <div className="p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent" />
      </div>
    );
  }

  const isProActive = subData?.plan === "PRO" || subData?.plan === "PREMIUM";

  return (
    <div className="space-y-6">
      {/* STATUS DA LICENÇA OPERACIONAL */}
      <div className="p-6 rounded-xl bg-[#0f172a] text-white border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <span
              className={`px-2.5 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase border ${
                isProActive
                  ? "bg-emerald-950 text-emerald-400 border-emerald-800"
                  : "bg-amber-950 text-amber-400 border-amber-800"
              }`}
            >
              Licença Vigente:{" "}
              {subData?.plan === "PREMIUM"
                ? "CORPORATE PREMIUM"
                : subData?.plan === "PRO"
                ? "PROFISSIONAL PRO"
                : "BÁSICO (AVALIAÇÃO — 7 LANÇAMENTOS)"}
            </span>
          </div>
          <h2 className="text-lg font-bold text-white pt-1">
            {isProActive
              ? "Licença operacional ativa com escrituração e módulos ilimitados."
              : "Ambiente em modo de avaliação (limitado a 7 lançamentos e 1 recibo)."}
          </h2>
          <p className="text-xs text-slate-400">
            {isProActive && subData?.planExpiresAt
              ? `Vigência contratual até ${new Date(subData.planExpiresAt).toLocaleDateString("pt-BR")}`
              : "Contrate a licença PRO ou PREMIUM para habilitar conciliação OFX, projeção 90 dias e cobrança Pix ilimitada."}
          </p>
        </div>

        {!isProActive && !showCheckout && (
          <button
            onClick={() => openCheckoutForPlan("PRO")}
            className="py-2.5 px-5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition-colors shrink-0"
          >
            Contratar Licença PRO via Pix
          </button>
        )}
      </div>

      {/* TABELA CORPORATIVA DE PLANOS */}
      {!showCheckout && !isProActive && (
        <div className="space-y-5">
          <div className="flex items-center justify-center space-x-2">
            <button
              type="button"
              onClick={() => setBillingCycle("MONTHLY")}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors border ${
                billingCycle === "MONTHLY"
                  ? "bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700"
              }`}
            >
              Faturamento Mensal
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("ANNUAL")}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors border ${
                billingCycle === "ANNUAL"
                  ? "bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700"
              }`}
            >
              Contrato Anual à Vista no Pix (Desconto Corporativo de 38%)
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* PLANO AVALIAÇÃO */}
            <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Homologação / Teste
                  </span>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                    Avaliação
                  </h3>
                  <p className="text-2xl font-mono font-bold text-slate-900 dark:text-white mt-2">
                    R$ 0,00
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Acesso restrito para validação da interface.
                  </p>
                </div>
                <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Limite de <strong>7 lançamentos</strong> mensais</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Emissão de <strong>1 recibo</strong> para teste</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Cadastro de até <strong>3 tomadores</strong></span>
                  </li>
                  <li className="flex items-center space-x-2 text-slate-400 line-through">
                    <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Conciliação bancária OFX / CSV</span>
                  </li>
                  <li className="flex items-center space-x-2 text-slate-400 line-through">
                    <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Projeção de tesouraria 60 / 90 dias</span>
                  </li>
                  <li className="flex items-center space-x-2 text-slate-400 line-through">
                    <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Dossiê Contábil PDF para Bancos</span>
                  </li>
                </ul>
              </div>
              <span className="block text-center py-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-500">
                Modalidade Atual
              </span>
            </div>

            {/* PLANO PRO */}
            <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border-2 border-blue-600 relative space-y-5 shadow-md flex flex-col justify-between">
              <span className="absolute -top-3 right-5 px-2.5 py-0.5 rounded bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wider">
                Licença Recomendada
              </span>
              <div className="space-y-4">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                  <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                    Gestão Operacional Completa
                  </span>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                    Profissional PRO
                  </h3>
                  {billingCycle === "ANNUAL" ? (
                    <div className="mt-2">
                      <div className="flex items-baseline space-x-1.5">
                        <span className="text-2xl font-mono font-bold text-slate-900 dark:text-white">
                          R$ 24,75
                        </span>
                        <span className="text-xs text-slate-500">/mês</span>
                      </div>
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                        R$ 297,00/ano à vista no Pix (Economia de R$ 181,80)
                      </p>
                    </div>
                  ) : (
                    <div className="mt-2">
                      <span className="text-2xl font-mono font-bold text-slate-900 dark:text-white">
                        R$ 39,90
                      </span>
                      <span className="text-xs text-slate-500"> /mês</span>
                      <p className="text-xs text-slate-500 mt-0.5">Ciclo mensal renovável</p>
                    </div>
                  )}
                </div>

                <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200">
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="font-semibold">Escrituração, Tomadores e Recibos Ilimitados</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Carteira de Cobrança Pix EMV + Notificação WhatsApp</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Projeção de Fluxo de Caixa 30 / 60 / 90 dias</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Conciliação de Extrato Bancário OFX e CSV</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Segregação Contábil PF x PJ e Cálculo de Pró-Labore</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Apuração de Isenção IRPF & Consolidado DASN-SIMEI</span>
                  </li>
                </ul>
              </div>

              <button
                onClick={() => openCheckoutForPlan("PRO")}
                className="w-full py-2.5 px-5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition-colors flex items-center justify-center space-x-2"
              >
                <span>
                  {billingCycle === "ANNUAL"
                    ? "Contratar PRO Anual (R$ 297,00)"
                    : "Contratar PRO Mensal (R$ 39,90)"}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* PLANO PREMIUM */}
            <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 space-y-5 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    Governança & Crédito Bancário
                  </span>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                    Corporate PREMIUM
                  </h3>
                  {billingCycle === "ANNUAL" ? (
                    <div className="mt-2">
                      <div className="flex items-baseline space-x-1.5">
                        <span className="text-2xl font-mono font-bold text-slate-900 dark:text-white">
                          R$ 41,40
                        </span>
                        <span className="text-xs text-slate-500">/mês</span>
                      </div>
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-0.5">
                        R$ 497,00/ano à vista no Pix (Economia de R$ 341,80)
                      </p>
                    </div>
                  ) : (
                    <div className="mt-2">
                      <span className="text-2xl font-mono font-bold text-slate-900 dark:text-white">
                        R$ 69,90
                      </span>
                      <span className="text-xs text-slate-500"> /mês</span>
                      <p className="text-xs text-slate-500 mt-0.5">Ciclo mensal renovável</p>
                    </div>
                  )}
                </div>

                <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-slate-800 dark:text-slate-200 shrink-0" />
                    <span className="font-semibold">Todos os módulos da licença PRO</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-slate-800 dark:text-slate-200 shrink-0" />
                    <span>Emissão de <strong>Dossiê Contábil PDF</strong> p/ Bancos</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-slate-800 dark:text-slate-200 shrink-0" />
                    <span>Simulador de Desenquadramento SIMEI → Simples</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-slate-800 dark:text-slate-200 shrink-0" />
                    <span>Parametrização Técnica NFS-e Nacional (ADN)</span>
                  </li>
                  <li className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-slate-800 dark:text-slate-200 shrink-0" />
                    <span>Suporte Técnico Prioritário via WhatsApp</span>
                  </li>
                </ul>
              </div>

              <button
                onClick={() => openCheckoutForPlan("PREMIUM")}
                className="w-full py-2.5 px-5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold text-xs hover:opacity-90 transition-opacity flex items-center justify-center space-x-2"
              >
                <span>
                  {billingCycle === "ANNUAL"
                    ? "Contratar PREMIUM Anual (R$ 497,00)"
                    : "Contratar PREMIUM Mensal (R$ 69,90)"}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CHECKOUT CORPORATIVO */}
      {showCheckout && !paymentSuccess && !pixData && (
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4 gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Ordem de Licenciamento — Plano {selectedPlanName} (
                {billingCycle === "ANNUAL" ? "Anual 12 Meses" : "Mensal 30 Dias"})
              </span>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 font-mono">
                Valor de Liquidação: R$ {selectedPlanAmount.toFixed(2).replace(".", ",")}
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCheckoutTab("DIRECT_PIX")}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center space-x-1.5 border ${
                  checkoutTab === "DIRECT_PIX"
                    ? "bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Transferência Pix (Caixa Econômica)</span>
              </button>

              <button
                type="button"
                onClick={() => setCheckoutTab("CARD")}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center space-x-1.5 border ${
                  checkoutTab === "CARD"
                    ? "bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Cartão de Crédito</span>
              </button>

              <button
                onClick={() => setShowCheckout(false)}
                className="px-3 py-2 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-semibold"
              >
                Cancelar
              </button>
            </div>
          </div>

          {checkoutTab === "DIRECT_PIX" ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-6 p-5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-4">
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 rounded-lg bg-slate-900 text-white">
                    <Landmark className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Dados Bancários para Liquidação
                    </span>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {SUBSCRIPTION_PIX_RECEIVER.bankName}
                    </h4>
                  </div>
                </div>

                <div className="space-y-2 text-xs bg-white dark:bg-slate-900 p-4 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Titular Favorecido:</span>
                    <strong className="text-slate-900 dark:text-white font-bold">
                      {SUBSCRIPTION_PIX_RECEIVER.beneficiaryName}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Instituição Financeira:</span>
                    <strong className="text-slate-900 dark:text-white font-semibold">
                      {SUBSCRIPTION_PIX_RECEIVER.bankName}
                    </strong>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Chave Pix (CPF):</span>
                    <div className="flex items-center space-x-2">
                      <strong className="font-mono text-xs text-blue-600 dark:text-blue-400">
                        {SUBSCRIPTION_PIX_RECEIVER.pixKey}
                      </strong>
                      <button
                        type="button"
                        onClick={handleCopyRawKey}
                        className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-[10px] border border-slate-200 dark:border-slate-700"
                      >
                        {copiedKey ? "Copiado" : "Copiar CPF"}
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-slate-500">Valor do Documento:</span>
                    <strong className="text-sm font-mono font-bold text-slate-900 dark:text-white">
                      R$ {selectedPlanAmount.toFixed(2).replace(".", ",")}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    1. Payload EMV Pix Copia e Cola (R$ {selectedPlanAmount.toFixed(2).replace(".", ",")})
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      readOnly
                      value={directPixPayload}
                      className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 font-mono truncate"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopyPix(directPixPayload)}
                      className="py-2.5 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-semibold text-xs flex items-center space-x-1.5 shrink-0"
                    >
                      {copiedPix ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedPix ? "Copiado" : "Copiar Código"}</span>
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    2. Confirmação de Liquidação e Liberação Imediata
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Após efetuar a transferência Pix para Ramon Santos Cerqueira, encaminhe o comprovante para ativação imediata da licença <strong>{selectedPlanName}</strong>:
                  </p>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `Olá Ramon! Realizei a transferência Pix de R$ ${selectedPlanAmount
                        .toFixed(2)
                        .replace(".", ",")} para a chave CPF ${
                        SUBSCRIPTION_PIX_RECEIVER.pixKey
                      } (Caixa Econômica) referente ao licenciamento do Plano ${selectedPlanName} (${
                        billingCycle === "ANNUAL" ? "Anual" : "Mensal"
                      }) no MEI Fácil ERP. Segue comprovante para ativação:`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-semibold text-xs flex items-center justify-center space-x-2"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Encaminhar Comprovante & Solicitar Ativação</span>
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {errorMessage && (
                <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center space-x-2">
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

      {paymentSuccess && (
        <div className="p-6 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center space-y-3">
          <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Licença Ativada com Sucesso
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            Sua conta agora opera sob a licença <strong>{selectedPlanName}</strong> com todos os recursos habilitados.
          </p>
          <button
            onClick={() => {
              setPaymentSuccess(false);
              setShowCheckout(false);
            }}
            className="py-2 px-6 rounded-lg bg-slate-900 text-white font-semibold text-xs"
          >
            Retornar ao Painel
          </button>
        </div>
      )}

      {pixData && !paymentSuccess && (
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Liquidação via Pix
          </h3>
          <div className="space-y-2 max-w-md mx-auto">
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={pixData.qrCode}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-mono truncate"
              />
              <button
                onClick={() => handleCopyPix(pixData.qrCode)}
                className="py-2 px-4 rounded-lg bg-slate-900 text-white font-semibold text-xs shrink-0"
              >
                {copiedPix ? "Copiado" : "Copiar"}
              </button>
            </div>
          </div>
          <div className="text-xs text-slate-500 flex items-center justify-center space-x-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>Aguardando compensação bancária automática.</span>
          </div>
        </div>
      )}
    </div>
  );
}
