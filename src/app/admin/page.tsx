"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Layout from "@/components/Layout";
import { formatCpfCnpj } from "@/lib/validations";
import { SUBSCRIPTION_PIX_RECEIVER, PLAN_PRICES } from "@/lib/plans";
import { generatePixCopyPaste } from "@/lib/pix";
import {
  ShieldAlert,
  Crown,
  Users,
  Search,
  CheckCircle2,
  Ban,
  Unlock,
  KeyRound,
  Trash2,
  MessageCircle,
  Download,
  TrendingUp,
  DollarSign,
  AlertTriangle,
  RefreshCw,
  Landmark,
  X,
} from "lucide-react";

interface AdminUserItem {
  id: string;
  name?: string | null;
  issuerName?: string | null;
  email: string;
  cpfCnpj?: string | null;
  whatsappPhone?: string | null;
  plan: "FREE" | "PRO" | "PREMIUM";
  effectivePlan: "FREE" | "PRO" | "PREMIUM" | "EXPIRED";
  planExpiresAt?: string | null;
  daysRemaining?: number | null;
  role: string;
  isBlocked: boolean;
  acquisitionChannel?: string | null;
  createdAt: string;
  _count: {
    transactions: number;
    receipts: number;
    clients: number;
  };
}

interface AdminStats {
  totalUsers: number;
  activeProCount: number;
  activePremiumCount: number;
  totalPaidActive: number;
  freeCount: number;
  expiredCount: number;
  blockedCount: number;
  estimatedMrr: number;
  estimatedArr: number;
  totalRevenueApproved: number;
}

export default function AdminDashboardPage() {
  const { status } = useSession();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [recentPayments, setRecentPayments] = useState<any[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [planFilter, setPlanFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Action Modals
  const [activatingUser, setActivatingUser] = useState<AdminUserItem | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<"PRO" | "PREMIUM">("PRO");
  const [selectedDays, setSelectedDays] = useState<number>(365);
  const [customAmount, setCustomAmount] = useState<string>(String(PLAN_PRICES.PRO_ANNUAL));

  const [resetPwdUser, setResetPwdUser] = useState<AdminUserItem | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    } else if (status === "authenticated") {
      fetchAdminData();
    }
  }, [status, router, planFilter, statusFilter]);

  const fetchAdminData = async (q = searchQuery) => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (planFilter !== "ALL") params.set("plan", planFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);

      const res = await fetch(`/api/admin/users?${params.toString()}`);
      if (res.status === 403) {
        setAccessDenied(true);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
        setUsers(data.users || []);
        setRecentPayments(data.recentPayments || []);
      }
    } catch (err) {
      console.error("Erro ao carregar Painel Admin:", err);
    } finally {
      setLoading(false);
    }
  };

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 5000);
  };

  const handleOpenActivateModal = (u: AdminUserItem, defaultPlan: "PRO" | "PREMIUM" = "PRO", days = 365) => {
    setActivatingUser(u);
    setSelectedPlan(defaultPlan);
    setSelectedDays(days);
    const amt =
      defaultPlan === "PREMIUM"
        ? days >= 300
          ? PLAN_PRICES.PREMIUM_ANNUAL
          : PLAN_PRICES.PREMIUM
        : days >= 300
        ? PLAN_PRICES.PRO_ANNUAL
        : PLAN_PRICES.PRO;
    setCustomAmount(String(amt));
  };

  const handleConfirmActivation = async () => {
    if (!activatingUser) return;
    try {
      setProcessingId(activatingUser.id);
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: activatingUser.id,
          action: "ACTIVATE_PLAN",
          plan: selectedPlan,
          durationDays: selectedDays,
          amountPaid: parseFloat(customAmount) || 0,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`✓ ${data.message}`);
        setActivatingUser(null);
        fetchAdminData();
      } else {
        alert(data.error || "Erro ao ativar assinatura.");
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeactivatePlan = async (u: AdminUserItem) => {
    if (!confirm(`Desativar assinatura de ${u.name || u.email} e voltar para o Plano Grátis?`))
      return;
    try {
      setProcessingId(u.id);
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: u.id,
          action: "DEACTIVATE_PLAN",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`✓ ${data.message}`);
        fetchAdminData();
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleToggleBlock = async (u: AdminUserItem) => {
    const label = u.isBlocked ? "DESBLOQUEAR" : "BLOQUEAR";
    if (!confirm(`Deseja realmente ${label} o acesso de ${u.name || u.email}?`)) return;
    try {
      setProcessingId(u.id);
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: u.id,
          action: "TOGGLE_BLOCK",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`✓ ${data.message}`);
        fetchAdminData();
      } else {
        alert(data.error || "Não foi possível alterar o bloqueio.");
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmResetPassword = async () => {
    if (!resetPwdUser || newPasswordInput.length < 6) {
      alert("Informe uma nova senha com no mínimo 6 caracteres.");
      return;
    }
    try {
      setProcessingId(resetPwdUser.id);
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: resetPwdUser.id,
          action: "RESET_PASSWORD",
          newPassword: newPasswordInput,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`✓ Senha de ${resetPwdUser.name || resetPwdUser.email} alterada com sucesso!`);
        setResetPwdUser(null);
        setNewPasswordInput("");
      } else {
        alert(data.error || "Erro ao alterar senha.");
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteUser = async (u: AdminUserItem) => {
    if (
      !confirm(
        `ATENÇÃO: Excluir permanentemente a conta de ${u.name || u.email} e todos os lançamentos? Esta ação não pode ser desfeita.`
      )
    )
      return;
    try {
      setProcessingId(u.id);
      const res = await fetch(`/api/admin/users?id=${u.id}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        showToast(`✓ ${data.message}`);
        fetchAdminData();
      } else {
        alert(data.error || "Erro ao excluir conta.");
      }
    } finally {
      setProcessingId(null);
    }
  };

  const exportSubscribersCSV = () => {
    if (!users.length) return;
    const headers = [
      "ID",
      "Nome",
      "Email",
      "CPF_CNPJ",
      "WhatsApp",
      "Plano",
      "Status",
      "Vencimento",
      "Lancamentos",
      "Recibos",
      "Criado_Em",
    ];
    const rows = users.map((u) => [
      u.id,
      `"${(u.name || u.issuerName || "").replace(/"/g, '""')}"`,
      u.email,
      u.cpfCnpj || "",
      u.whatsappPhone || "",
      u.plan,
      u.isBlocked ? "BLOQUEADO" : u.effectivePlan,
      u.planExpiresAt ? new Date(u.planExpiresAt).toLocaleDateString("pt-BR") : "N/A",
      u._count.transactions,
      u._count.receipts,
      new Date(u.createdAt).toLocaleDateString("pt-BR"),
    ]);

    const csv = "\uFEFF" + [headers.join(";"), ...rows.map((r) => r.join(";"))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `assinantes_mei_facil_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const buildRenewalWhatsAppUrl = (u: AdminUserItem) => {
    const cleanPhone = (u.whatsappPhone || "").replace(/\D/g, "");
    const phone = cleanPhone
      ? cleanPhone.startsWith("55")
        ? cleanPhone
        : `55${cleanPhone}`
      : "";

    const pixCode = generatePixCopyPaste({
      pixKey: SUBSCRIPTION_PIX_RECEIVER.pixKey,
      merchantName: SUBSCRIPTION_PIX_RECEIVER.beneficiaryName,
      merchantCity: SUBSCRIPTION_PIX_RECEIVER.city,
      amount: PLAN_PRICES.PRO_ANNUAL,
      txid: "RENOVACAOMEI",
      description: "ASSINATURA PRO MEI FACIL",
    });

    const msg = [
      `Olá, *${u.name || u.issuerName || "Empreendedor MEI"}*! Tudo bem?`,
      ``,
      `Aqui é o *Ramon Santos Cerqueira*, do *MEI Fácil*.`,
      u.effectivePlan === "EXPIRED"
        ? `Notamos que sua assinatura do Copiloto MEI Fácil venceu. Para continuar com lançamentos, recibos e cobranças Pix ilimitadas:`
        : `Para liberar seu acesso completo ao *Plano PRO do MEI Fácil* (Lançamentos, Cobranças Pix e Extrato OFX ilimitados):`,
      ``,
      `🏦 *Banco:* ${SUBSCRIPTION_PIX_RECEIVER.bankName}`,
      `👤 *Favorecido:* ${SUBSCRIPTION_PIX_RECEIVER.beneficiaryName}`,
      `🔑 *Chave Pix (CPF):* ${SUBSCRIPTION_PIX_RECEIVER.pixKey}`,
      `💰 *Plano Mensal:* R$ ${PLAN_PRICES.PRO.toFixed(2).replace(".", ",")} | *Plano Anual (38% OFF):* R$ ${PLAN_PRICES.PRO_ANNUAL.toFixed(2).replace(".", ",")}`,
      ``,
      `📋 *Pix Copia e Cola Anual (R$ ${PLAN_PRICES.PRO_ANNUAL.toFixed(2).replace(".", ",")}):*`,
      pixCode,
      ``,
      `Assim que transferir, me envie o comprovante por aqui que ativo sua conta na mesma hora!`,
    ].join("\n");

    const encoded = encodeURIComponent(msg);
    return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
  };

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  if (accessDenied) {
    return (
      <Layout>
        <div className="p-12 rounded-3xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-center space-y-4 max-w-lg mx-auto my-12">
          <ShieldAlert className="w-14 h-14 text-rose-600 mx-auto" />
          <h1 className="text-2xl font-black text-slate-900 dark:text-white">
            Acesso Restrito ao Proprietário
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Este Painel Administrativo é exclusivo para a conta Master (<strong>Ramon Santos Cerqueira — CPF 032.078.345-66</strong>).
          </p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-8">
        {/* MODAL 1: ATIVAR / RENOVAR ASSINATURA PIX CAIXA */}
        {activatingUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl w-full max-w-md p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600">
                    Liberação de Assinatura (Pix Caixa)
                  </span>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">
                    {activatingUser.name || activatingUser.email}
                  </h3>
                </div>
                <button
                  onClick={() => setActivatingUser(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    1. Escolha o Plano a Liberar
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPlan("PRO");
                        setCustomAmount(
                          String(selectedDays >= 300 ? PLAN_PRICES.PRO_ANNUAL : PLAN_PRICES.PRO)
                        );
                      }}
                      className={`py-2.5 px-3 rounded-xl text-xs font-black border transition-all ${
                        selectedPlan === "PRO"
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      ⚡ Plano PRO
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPlan("PREMIUM");
                        setCustomAmount(
                          String(
                            selectedDays >= 300 ? PLAN_PRICES.PREMIUM_ANNUAL : PLAN_PRICES.PREMIUM
                          )
                        );
                      }}
                      className={`py-2.5 px-3 rounded-xl text-xs font-black border transition-all ${
                        selectedPlan === "PREMIUM"
                          ? "bg-purple-600 text-white border-purple-600"
                          : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      👑 Plano PREMIUM
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    2. Período de Validade
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: "30 Dias (Mensal)", days: 30 },
                      { label: "1 Ano (365 Dias)", days: 365 },
                      { label: "7 Dias (Cortesia)", days: 7 },
                    ].map((opt) => (
                      <button
                        key={opt.days}
                        type="button"
                        onClick={() => {
                          setSelectedDays(opt.days);
                          const val =
                            opt.days === 7
                              ? 0
                              : selectedPlan === "PREMIUM"
                              ? opt.days >= 300
                                ? PLAN_PRICES.PREMIUM_ANNUAL
                                : PLAN_PRICES.PREMIUM
                              : opt.days >= 300
                              ? PLAN_PRICES.PRO_ANNUAL
                              : PLAN_PRICES.PRO;
                          setCustomAmount(String(val));
                        }}
                        className={`py-2 px-2 rounded-xl text-[11px] font-black border transition-all ${
                          selectedDays === opt.days
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    3. Valor Recebido no Pix Caixa (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-black"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  onClick={() => setActivatingUser(null)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-500"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleConfirmActivation}
                  disabled={processingId === activatingUser.id}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md"
                >
                  Confirmar e Liberar Acesso Agora
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 2: REDEFINIR SENHA DO CLIENTE MANUALMENTE */}
        {resetPwdUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl w-full max-w-md p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600">
                    Suporte ao Assinante
                  </span>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">
                    Trocar Senha: {resetPwdUser.name || resetPwdUser.email}
                  </h3>
                </div>
                <button
                  onClick={() => setResetPwdUser(null)}
                  className="p-1.5 rounded-xl text-slate-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Nova Senha Temporária (mín. 6 caracteres)
                </label>
                <input
                  type="text"
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder="Ex: mudar123"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-bold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setResetPwdUser(null)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-500"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleConfirmResetPassword}
                  className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black"
                >
                  Salvar Nova Senha
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CABEÇALHO DO PAINEL ADMIN MASTER */}
        <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-purple-950 text-white shadow-xl border border-indigo-800/50 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-black uppercase tracking-wider">
              <Landmark className="w-3.5 h-3.5" />
              <span>Central do Proprietário • Ramon Santos Cerqueira (Caixa CPF 032.078.345-66)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Painel Admin — Gestão de Assinaturas, Ativação Pix & Bloqueios
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              Ative em 1 clique clientes que pagaram no seu Pix da Caixa Econômica, renove planos anuais/mensais, bloqueie inadimplentes e acompanhe seu faturamento recorrente.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => fetchAdminData()}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center space-x-1.5 border border-white/15"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Atualizar</span>
            </button>
            <button
              onClick={exportSubscribersCSV}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center space-x-1.5 shadow-lg"
            >
              <Download className="w-4 h-4" />
              <span>Exportar Base CSV</span>
            </button>
          </div>
        </div>

        {feedback && (
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-black flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {/* KPIs FINANCEIROS E DE ASSINANTES */}
        {stats && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                <span>MRR (Receita Mensal)</span>
                <DollarSign className="w-4 h-4 text-emerald-500" />
              </div>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                R$ {stats.estimatedMrr.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[11px] text-slate-400">
                ARR Anual: R$ {stats.estimatedArr.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </span>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                <span>Caixa Recebido (Pix/MP)</span>
                <TrendingUp className="w-4 h-4 text-indigo-500" />
              </div>
              <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">
                R$ {stats.totalRevenueApproved.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[11px] text-slate-400">Pagamentos confirmados</span>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                <span>Assinantes Pagos Ativos</span>
                <Crown className="w-4 h-4 text-amber-500" />
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                {stats.totalPaidActive}
              </p>
              <span className="text-[11px] text-slate-400">
                {stats.activeProCount} PRO • {stats.activePremiumCount} PREMIUM
              </span>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                <span>No Plano Grátis (Leads)</span>
                <Users className="w-4 h-4 text-slate-500" />
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                {stats.freeCount}
              </p>
              <span className="text-[11px] text-slate-400">
                Total cadastrados: {stats.totalUsers}
              </span>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
              <div className="flex items-center justify-between text-xs font-bold text-rose-500">
                <span>Vencidos / Bloqueados</span>
                <AlertTriangle className="w-4 h-4 text-rose-500" />
              </div>
              <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
                {stats.expiredCount} / {stats.blockedCount}
              </p>
              <span className="text-[11px] text-slate-400">Cobrar renovação no WhatsApp</span>
            </div>
          </div>
        )}

        {/* BARRA DE BUSCA E FILTROS DE ASSINANTES */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchAdminData(searchQuery);
              }}
              className="relative flex-1 flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar cliente por Nome, E-mail, CPF/CNPJ ou WhatsApp..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black"
              >
                Buscar
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold border border-slate-200 dark:border-slate-700"
              >
                <option value="ALL">Todos os Planos</option>
                <option value="FREE">Plano Grátis (Degustação)</option>
                <option value="PRO">Plano PRO (R$ 39,90 / R$ 297)</option>
                <option value="PREMIUM">Plano PREMIUM (R$ 69,90 / R$ 497)</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold border border-slate-200 dark:border-slate-700"
              >
                <option value="ALL">Todos os Status</option>
                <option value="ACTIVE_PAID">Assinantes Pagos Ativos</option>
                <option value="EXPIRED">Assinatura Vencida</option>
                <option value="BLOCKED">Contas Bloqueadas</option>
              </select>
            </div>
          </div>

          {/* LISTA DE USUÁRIOS & AÇÕES ADMINISTRATIVAS */}
          <div className="space-y-3 pt-2">
            {users.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-sm font-bold">
                Nenhum usuário encontrado para o filtro selecionado.
              </div>
            ) : (
              users.map((u) => (
                <div
                  key={u.id}
                  className={`p-5 rounded-2xl border transition-all flex flex-col xl:flex-row xl:items-center justify-between gap-4 ${
                    u.isBlocked
                      ? "bg-rose-50/50 dark:bg-rose-950/20 border-rose-300 dark:border-rose-800"
                      : u.effectivePlan === "PRO" || u.effectivePlan === "PREMIUM"
                      ? "bg-emerald-50/30 dark:bg-emerald-950/15 border-emerald-200/80 dark:border-emerald-900/50"
                      : "bg-slate-50 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-700/70"
                  }`}
                >
                  {/* Dados do Cliente */}
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">
                        {u.name || u.issuerName || "Sem Nome"}
                      </h3>
                      {u.role === "ADMIN" || u.cpfCnpj === "03207834566" ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                          👑 Proprietário / Admin
                        </span>
                      ) : null}

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                          u.isBlocked
                            ? "bg-rose-600 text-white"
                            : u.effectivePlan === "PREMIUM"
                            ? "bg-purple-600 text-white"
                            : u.effectivePlan === "PRO"
                            ? "bg-emerald-600 text-white"
                            : u.effectivePlan === "EXPIRED"
                            ? "bg-amber-500 text-white"
                            : "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        {u.isBlocked
                          ? "🚫 BLOQUEADO"
                          : u.effectivePlan === "EXPIRED"
                          ? "⚠️ PLANO VENCIDO"
                          : `Plano ${u.plan}`}
                      </span>

                      {u.planExpiresAt && (
                        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          • Vence em: {new Date(u.planExpiresAt).toLocaleDateString("pt-BR")}{" "}
                          ({u.daysRemaining && u.daysRemaining >= 0 ? `${u.daysRemaining}d restantes` : "Expirado"})
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span>✉️ {u.email}</span>
                      {u.cpfCnpj && <span>🪪 {formatCpfCnpj(u.cpfCnpj)}</span>}
                      {u.whatsappPhone && <span>📱 {u.whatsappPhone}</span>}
                      <span>
                        📊 Uso: <strong>{u._count.transactions}</strong> lançamentos •{" "}
                        <strong>{u._count.receipts}</strong> recibos •{" "}
                        <strong>{u._count.clients}</strong> clientes
                      </span>
                    </div>
                  </div>

                  {/* Botões de Ação Rápida do Administrador */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {/* Ativar PRO 30d */}
                    <button
                      onClick={() => handleOpenActivateModal(u, "PRO", 30)}
                      className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black transition-all shadow-xs"
                    >
                      + Ativar PRO 30d
                    </button>

                    {/* Ativar PRO 1 Ano (R$ 297) */}
                    <button
                      onClick={() => handleOpenActivateModal(u, "PRO", 365)}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black transition-all shadow-xs"
                    >
                      + Ativar Anual (365d)
                    </button>

                    {/* Desativar Plano se for PRO/PREMIUM */}
                    {u.plan !== "FREE" && (
                      <button
                        onClick={() => handleDeactivatePlan(u)}
                        className="px-3 py-2 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[11px] font-bold hover:bg-amber-200 transition-all"
                      >
                        Voltar p/ Grátis
                      </button>
                    )}

                    {/* Cobrar Renovação / Enviar Pix no WhatsApp */}
                    <a
                      href={buildRenewalWhatsAppUrl(u)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold flex items-center space-x-1 hover:bg-emerald-100"
                      title="Enviar cobrança com seu Pix CPF Caixa no WhatsApp do cliente"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Cobrar Pix</span>
                    </a>

                    {/* Trocar Senha */}
                    <button
                      onClick={() => {
                        setResetPwdUser(u);
                        setNewPasswordInput("");
                      }}
                      className="p-2 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300"
                      title="Redefinir senha do cliente"
                    >
                      <KeyRound className="w-4 h-4" />
                    </button>

                    {/* Bloquear / Desbloquear */}
                    <button
                      onClick={() => handleToggleBlock(u)}
                      className={`p-2 rounded-xl transition-colors ${
                        u.isBlocked
                          ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                          : "bg-rose-100 dark:bg-rose-950/60 text-rose-600 hover:bg-rose-200"
                      }`}
                      title={u.isBlocked ? "Desbloquear Conta" : "Bloquear Conta"}
                    >
                      {u.isBlocked ? <Unlock className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                    </button>

                    {/* Excluir Conta */}
                    <button
                      onClick={() => handleDeleteUser(u)}
                      className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title="Excluir Conta Permanentemente"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* HISTÓRICO DE PAGAMENTOS & ATIVAÇÕES PIX CAIXA / MERCADO PAGO */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
          <h2 className="text-lg font-black text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
            Histórico de Recebimentos & Ativações de Assinatura
          </h2>

          {recentPayments.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">
              Nenhum pagamento registrado ainda. Quando você clicar em "+ Ativar PRO" ou receber pelo checkout, o histórico aparecerá aqui.
            </p>
          ) : (
            <div className="space-y-2">
              {recentPayments.map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-[11px] text-slate-400">
                      {new Date(p.createdAt).toLocaleDateString("pt-BR")}
                    </span>
                    <strong className="text-slate-900 dark:text-white">
                      {p.user?.name || p.user?.email || "Assinante"}
                    </strong>
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-bold">
                      {p.paymentMethod || "Pix / Cartão"}
                    </span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        p.status === "approved"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {p.status === "approved" ? "✓ APROVADO" : p.status}
                    </span>
                    <strong className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                      R$ {Number(p.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </strong>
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
