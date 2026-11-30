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
  Search,
  CheckCircle2,
  Ban,
  Unlock,
  KeyRound,
  Trash2,
  MessageCircle,
  Download,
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

  const [searchQuery, setSearchQuery] = useState("");
  const [planFilter, setPlanFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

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

  const handleOpenActivateModal = (
    u: AdminUserItem,
    defaultPlan: "PRO" | "PREMIUM" = "PRO",
    days = 365
  ) => {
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
        showToast(data.message);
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
    if (!confirm(`Revogar licença de ${u.name || u.email} e retornar para Avaliação?`))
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
        showToast(data.message);
        fetchAdminData();
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleToggleBlock = async (u: AdminUserItem) => {
    const label = u.isBlocked ? "DESBLOQUEAR" : "SUSPENDER";
    if (!confirm(`Confirma ${label} o acesso da credencial ${u.name || u.email}?`)) return;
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
        showToast(data.message);
        fetchAdminData();
      } else {
        alert(data.error || "Não foi possível alterar o status de bloqueio.");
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
        showToast(`Credencial de ${resetPwdUser.name || resetPwdUser.email} atualizada.`);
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
        `ATENÇÃO: Excluir permanentemente o registro de ${u.name || u.email} e toda a escrituração vinculada?`
      )
    )
      return;
    try {
      setProcessingId(u.id);
      const res = await fetch(`/api/admin/users?id=${u.id}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message);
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
      "Titular",
      "Email",
      "CPF_CNPJ",
      "WhatsApp",
      "Licenca",
      "Status",
      "Vigencia",
      "Lancamentos",
      "Titulos",
      "Data_Credenciamento",
    ];
    const rows = users.map((u) => [
      u.id,
      `"${(u.name || u.issuerName || "").replace(/"/g, '""')}"`,
      u.email,
      u.cpfCnpj || "",
      u.whatsappPhone || "",
      u.plan,
      u.isBlocked ? "SUSPENSO" : u.effectivePlan,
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
    link.download = `licenciados_mei_facil_${new Date().toISOString().slice(0, 10)}.csv`;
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
      description: "LICENCA PRO MEI FACIL",
    });

    const msg = [
      `Prezado(a) *${u.name || u.issuerName || "Contribuinte"}*,`,
      ``,
      `Comunicado do Departamento de Licenciamento — *MEI Fácil ERP* (*Ramon Santos Cerqueira*).`,
      `Para ativação ou renovação da sua Licença Operacional *PRO* (Escrituração, Cobrança Pix e Conciliação OFX ilimitadas):`,
      ``,
      `• *Instituição:* ${SUBSCRIPTION_PIX_RECEIVER.bankName}`,
      `• *Favorecido:* ${SUBSCRIPTION_PIX_RECEIVER.beneficiaryName}`,
      `• *Chave Pix (CPF):* ${SUBSCRIPTION_PIX_RECEIVER.pixKey}`,
      `• *Ciclo Mensal:* R$ ${PLAN_PRICES.PRO.toFixed(2).replace(".", ",")} | *Ciclo Anual (38% Desconto):* R$ ${PLAN_PRICES.PRO_ANNUAL.toFixed(2).replace(".", ",")}`,
      ``,
      `*Payload Pix Copia e Cola Anual (R$ ${PLAN_PRICES.PRO_ANNUAL.toFixed(2).replace(".", ",")}):*`,
      pixCode,
    ].join("\n");

    const encoded = encodeURIComponent(msg);
    return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
  };

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6f9] dark:bg-[#0b0f19]">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent" />
      </div>
    );
  }

  if (accessDenied) {
    return (
      <Layout>
        <div className="p-10 rounded-xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-center space-y-3 max-w-lg mx-auto my-12">
          <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">
            Acesso Restrito à Administração Master
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Módulo exclusivo da credencial Master (<strong>Ramon Santos Cerqueira — CPF 032.078.345-66</strong>).
          </p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        {/* MODAL 1: HOMOLOGAR LICENÇA */}
        {activatingUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl w-full max-w-md p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                    Provisionamento de Licença Operacional
                  </span>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {activatingUser.name || activatingUser.email}
                  </h3>
                </div>
                <button
                  onClick={() => setActivatingUser(null)}
                  className="p-1 rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    1. Modalidade de Licença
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
                      className={`py-2 px-3 rounded-lg text-xs font-semibold border ${
                        selectedPlan === "PRO"
                          ? "bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600"
                          : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      Profissional PRO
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
                      className={`py-2 px-3 rounded-lg text-xs font-semibold border ${
                        selectedPlan === "PREMIUM"
                          ? "bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600"
                          : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      Corporate PREMIUM
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    2. Prazo de Vigência
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: "30 Dias (Mensal)", days: 30 },
                      { label: "365 Dias (Anual)", days: 365 },
                      { label: "7 Dias (Teste)", days: 7 },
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
                        className={`py-2 px-2 rounded-lg text-[11px] font-semibold border ${
                          selectedDays === opt.days
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    3. Valor Liquidado via Pix Caixa (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  onClick={() => setActivatingUser(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-500"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleConfirmActivation}
                  disabled={processingId === activatingUser.id}
                  className="px-5 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold"
                >
                  Efetivar Licenciamento
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 2: REDEFINIR CREDENCIAL */}
        {resetPwdUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl w-full max-w-md p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                    Segurança & Credenciais
                  </span>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Redefinir Senha: {resetPwdUser.name || resetPwdUser.email}
                  </h3>
                </div>
                <button
                  onClick={() => setResetPwdUser(null)}
                  className="p-1 rounded-md text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Nova Senha Temporária (mín. 6 caracteres)
                </label>
                <input
                  type="text"
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder="Ex: temp2026"
                  className="w-full px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-bold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setResetPwdUser(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-500"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleConfirmResetPassword}
                  className="px-5 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold"
                >
                  Atualizar Credencial
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CABEÇALHO CORPORATIVO ADMIN */}
        <div className="p-6 rounded-xl bg-[#0f172a] text-white border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2 text-xs text-blue-400 font-semibold">
              <Landmark className="w-3.5 h-3.5" />
              <span>Administração Master • Titular: Ramon Santos Cerqueira (Caixa CPF 032.078.345-66)</span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              Controle de Licenciamento, Receita Recorrente e Governança de Contas
            </h1>
            <p className="text-xs text-slate-400">
              Homologação de pagamentos Pix, suspensão de inadimplentes e auditoria de utilização da plataforma.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => fetchAdminData()}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center space-x-1.5 border border-slate-700"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sincronizar</span>
            </button>
            <button
              onClick={exportSubscribersCSV}
              className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center space-x-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar Relatório CSV</span>
            </button>
          </div>
        </div>

        {feedback && (
          <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {/* INDICADORES DE FATURAMENTO E CARTEIRA */}
        {stats && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                MRR (Receita Mensal)
              </span>
              <p className="text-2xl font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                R$ {stats.estimatedMrr.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[11px] text-slate-500 font-mono">
                ARR: R$ {stats.estimatedArr.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </span>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Faturamento Liquidado
              </span>
              <p className="text-2xl font-mono font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                R$ {stats.totalRevenueApproved.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[11px] text-slate-500">Acumulado confirmado</span>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Licenças Pagas Ativas
              </span>
              <p className="text-2xl font-mono font-bold text-blue-600 dark:text-blue-400 mt-1 tabular-nums">
                {stats.totalPaidActive}
              </p>
              <span className="text-[11px] text-slate-500">
                {stats.activeProCount} PRO • {stats.activePremiumCount} PREMIUM
              </span>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Contas em Avaliação
              </span>
              <p className="text-2xl font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {stats.freeCount}
              </p>
              <span className="text-[11px] text-slate-500">
                Base total: {stats.totalUsers} registros
              </span>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 block">
                Expiradas / Suspensas
              </span>
              <p className="text-2xl font-mono font-bold text-rose-700 dark:text-rose-400 mt-1 tabular-nums">
                {stats.expiredCount} / {stats.blockedCount}
              </p>
              <span className="text-[11px] text-slate-500">Ação de retenção pendente</span>
            </div>
          </div>
        )}

        {/* FILTROS E TABELA DE CREDENCIADOS */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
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
                  placeholder="Localizar titular por Razão Social, E-mail, CNPJ/CPF ou Telefone..."
                  className="w-full pl-10 pr-4 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold"
              >
                Filtrar
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value)}
                className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs font-semibold border border-slate-300 dark:border-slate-700"
              >
                <option value="ALL">Todas as Modalidades</option>
                <option value="FREE">Avaliação (Grátis)</option>
                <option value="PRO">Profissional PRO</option>
                <option value="PREMIUM">Corporate PREMIUM</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs font-semibold border border-slate-300 dark:border-slate-700"
              >
                <option value="ALL">Todos os Status</option>
                <option value="ACTIVE_PAID">Licenças Ativas</option>
                <option value="EXPIRED">Vigência Expirada</option>
                <option value="BLOCKED">Credenciais Suspensas</option>
              </select>
            </div>
          </div>

          {users.length === 0 ? (
            <div className="p-10 text-center text-slate-500 text-xs font-semibold">
              Nenhum registro localizado sob os parâmetros informados.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Titular / Empresa</th>
                    <th className="py-3 px-4">CNPJ / CPF</th>
                    <th className="py-3 px-4">Licença & Vigência</th>
                    <th className="py-3 px-4">Volume Escriturado</th>
                    <th className="py-3 px-4 text-right">Operações Administrativas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  {users.map((u) => (
                    <tr
                      key={u.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                          <span>{u.name || u.issuerName || "Titular Não Informado"}</span>
                          {(u.role === "ADMIN" || u.cpfCnpj === "03207834566") && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-slate-900 text-white dark:bg-blue-600">
                              Master
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {u.email} {u.whatsappPhone ? `• ${u.whatsappPhone}` : ""}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {u.cpfCnpj ? formatCpfCnpj(u.cpfCnpj) : "—"}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                            u.isBlocked
                              ? "bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800"
                              : u.effectivePlan === "PREMIUM" || u.effectivePlan === "PRO"
                              ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                              : u.effectivePlan === "EXPIRED"
                              ? "bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          {u.isBlocked
                            ? "Suspenso"
                            : u.effectivePlan === "EXPIRED"
                            ? "Expirado"
                            : u.plan}
                        </span>
                        {u.planExpiresAt && (
                          <div className="text-[10px] font-mono text-slate-400 mt-1">
                            Até {new Date(u.planExpiresAt).toLocaleDateString("pt-BR")}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {u._count.transactions} lanç. • {u._count.receipts} tít. •{" "}
                        {u._count.clients} cli.
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenActivateModal(u, "PRO", 30)}
                            className="px-2.5 py-1.5 rounded bg-slate-900 dark:bg-blue-600 text-white text-[11px] font-semibold"
                          >
                            +30d PRO
                          </button>

                          <button
                            onClick={() => handleOpenActivateModal(u, "PRO", 365)}
                            className="px-2.5 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-semibold"
                          >
                            +365d Anual
                          </button>

                          {u.plan !== "FREE" && (
                            <button
                              onClick={() => handleDeactivatePlan(u)}
                              className="px-2 py-1.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 text-[11px] font-semibold"
                            >
                              Revogar
                            </button>
                          )}

                          <a
                            href={buildRenewalWhatsAppUrl(u)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 text-[11px] font-semibold inline-flex items-center space-x-1"
                            title="Notificar cobrança Pix via WhatsApp"
                          >
                            <MessageCircle className="w-3 h-3 text-emerald-600" />
                            <span>Pix</span>
                          </a>

                          <button
                            onClick={() => {
                              setResetPwdUser(u);
                              setNewPasswordInput("");
                            }}
                            className="p-1.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                            title="Redefinir Credencial"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleToggleBlock(u)}
                            className={`p-1.5 rounded border ${
                              u.isBlocked
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-rose-50 text-rose-700 border-rose-200"
                            }`}
                            title={u.isBlocked ? "Reativar Acesso" : "Suspender Acesso"}
                          >
                            {u.isBlocked ? (
                              <Unlock className="w-3.5 h-3.5" />
                            ) : (
                              <Ban className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            onClick={() => handleDeleteUser(u)}
                            className="p-1.5 text-slate-400 hover:text-rose-600"
                            title="Excluir Registro"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* EXTRATO DE LIQUIDAÇÕES DE LICENCIAMENTO */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Diário de Liquidações e Provisionamentos de Licença
            </h2>
          </div>

          {recentPayments.length === 0 ? (
            <p className="text-xs text-slate-500 p-6">
              Nenhum lançamento de licenciamento registrado até o momento.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-500">
                    <th className="py-2.5 px-4">Data</th>
                    <th className="py-2.5 px-4">Titular</th>
                    <th className="py-2.5 px-4">Modalidade / Canal</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Valor (R$)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {recentPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 px-4 font-mono text-slate-500">
                        {new Date(p.createdAt).toLocaleDateString("pt-BR")}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                        {p.user?.name || p.user?.email || "Contribuinte"}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                        {p.paymentMethod || "Transferência Pix"}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                            p.status === "approved"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}
                        >
                          {p.status === "approved" ? "Liquidado" : p.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                        R$ {Number(p.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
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
