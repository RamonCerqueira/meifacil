"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Layout from "@/components/Layout";
import { generateReceiptPDF, downloadPDF } from "@/lib/pdf";
import { generatePixCopyPaste, buildWhatsAppChargeUrl } from "@/lib/pix";
import {
  FileCheck2,
  Download,
  Loader2,
  QrCode,
  MessageCircle,
  Copy,
  Check,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";

interface Client {
  id: string;
  name: string;
  cpfCnpj?: string;
  phone?: string;
  address?: string;
}

interface Service {
  id: string;
  name: string;
  price: number;
}

interface ReceivableItem {
  id: string;
  receiptNumber: string;
  amount: number;
  description: string;
  issueDate: string;
  dueDate?: string | null;
  status: "PENDING" | "PAID" | "OVERDUE" | "CANCELLED";
  pixKey?: string | null;
  pixPayload?: string | null;
  client?: Client;
  service?: Service;
}

export default function ReceiptsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [clients, setClients] = useState<Client[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [receivables, setReceivables] = useState<ReceivableItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"RECEIVABLES" | "NEW">("RECEIVABLES");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "OVERDUE" | "PAID">("ALL");

  // Form state
  const [selectedClientId, setSelectedClientId] = useState("");
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split("T")[0];
  });
  const [chargeStatus, setChargeStatus] = useState<"PENDING" | "PAID">("PENDING");
  const [pixKey, setPixKey] = useState("");
  const [issuerName, setIssuerName] = useState("");
  const [issuerDocument, setIssuerDocument] = useState("");
  const [issuerAddress, setIssuerAddress] = useState("");
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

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
      const [resCli, resSrv, resRec, resUser] = await Promise.all([
        fetch("/api/clients"),
        fetch("/api/services"),
        fetch("/api/receipts"),
        fetch("/api/user/issuer-info"),
      ]);

      if (resCli.ok) setClients(await resCli.json());
      if (resSrv.ok) setServices(await resSrv.json());
      if (resRec.ok) setReceivables(await resRec.json());
      if (resUser.ok) {
        const u = await resUser.json();
        if (u) {
          setIssuerName(u.issuerName || u.name || "");
          setIssuerDocument(u.issuerDocument || u.cpfCnpj || "");
          setIssuerAddress(u.issuerAddress || "");
          setPixKey(u.pixKey || u.cpfCnpj || "");
        }
      }
    } catch (err) {
      console.error("Erro ao carregar dados de cobranças e recibos:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleServiceChange = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    const srv = services.find((s) => s.id === serviceId);
    if (srv) {
      if (!description) setDescription(srv.name);
      setAmount(srv.price.toString());
    }
  };

  const handleCreateReceivable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClientId || !description || !amount) {
      alert("Selecione um cliente, descrição e valor.");
      return;
    }

    try {
      setSaving(true);
      const res = await fetch("/api/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: selectedClientId,
          serviceId: selectedServiceId || undefined,
          description,
          amount: parseFloat(amount),
          issueDate: new Date(),
          dueDate: dueDate ? new Date(dueDate) : undefined,
          status: chargeStatus,
          pixKey: pixKey || issuerDocument,
        }),
      });

      if (res.ok) {
        const created = await res.json();
        setReceivables((prev) => [created, ...prev]);
        setDescription("");
        setAmount("");
        setActiveTab("RECEIVABLES");
      } else {
        const err = await res.json();
        if (err.upgradeRequired) {
          if (confirm(`${err.error}\n\nDeseja conhecer o Plano PRO agora?`)) {
            router.push("/plans");
          }
        } else {
          alert(err.error || "Erro ao registrar cobrança.");
        }
      }
    } catch (err) {
      console.error("Erro ao criar cobrança:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleMarkAsPaid = async (item: ReceivableItem) => {
    try {
      const res = await fetch("/api/receipts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          status: "PAID",
          createTransaction: true,
        }),
      });
      if (res.ok) {
        loadData();
      }
    } catch (err) {
      console.error("Erro ao dar baixa na cobrança:", err);
    }
  };

  const handleDeleteReceivable = async (id: string) => {
    if (!confirm("Deseja realmente excluir esta cobrança/recibo?")) return;
    try {
      await fetch(`/api/receipts?id=${id}`, { method: "DELETE" });
      setReceivables((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDownloadPDF = async (item: ReceivableItem) => {
    try {
      const pdfBytes = await generateReceiptPDF({
        transaction: {
          id: item.receiptNumber,
          type: "INCOME",
          description: item.description,
          amount: Number(item.amount),
          date: item.issueDate || new Date(),
        },
        client: item.client,
        service: item.service,
        companyInfo: {
          name: issuerName || session?.user?.name || "MEI Prestador de Serviços",
          cnpj: issuerDocument || "00.000.000/0001-00",
          address: issuerAddress || "Brasil",
          phone: "(00) 00000-0000",
          email: session?.user?.email || "contato@mei.com",
        },
      });
      downloadPDF(pdfBytes, `Recibo_${item.receiptNumber}.pdf`);
    } catch (err) {
      console.error("Erro ao gerar PDF:", err);
    }
  };

  const getItemPixPayload = (item: ReceivableItem) => {
    if (item.pixPayload) return item.pixPayload;
    const key = item.pixKey || pixKey || issuerDocument;
    if (!key) return "";
    return generatePixCopyPaste({
      pixKey: key,
      merchantName: issuerName || session?.user?.name || "MEI",
      amount: Number(item.amount),
      txid: item.receiptNumber,
      description: item.description,
    });
  };

  const handleCopyPix = (item: ReceivableItem) => {
    const payload = getItemPixPayload(item);
    if (!payload) {
      alert("Configure sua Chave Pix em Meu CNPJ MEI ou no formulário para gerar o Pix Copia e Cola.");
      return;
    }
    navigator.clipboard.writeText(payload);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 3000);
  };

  const filteredReceivables = receivables.filter((r) => {
    if (statusFilter === "ALL") return true;
    return r.status === statusFilter;
  });

  const totals = receivables.reduce(
    (acc, r) => {
      const val = Number(r.amount);
      if (r.status === "OVERDUE") acc.overdue += val;
      else if (r.status === "PENDING") acc.pending += val;
      else if (r.status === "PAID") acc.paid += val;
      return acc;
    },
    { overdue: 0, pending: 0, paid: 0 }
  );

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
        {/* CABEÇALHO */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <FileCheck2 className="w-6 h-6" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                Contas a Receber, Cobrança Pix & Recibos
              </h1>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
              Painel <strong>“Quem me deve”</strong> com geração automática de Pix Copia e Cola, disparo por WhatsApp e baixa integrada ao Livro Caixa.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab("RECEIVABLES")}
              className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all ${
                activeTab === "RECEIVABLES"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              Painel Quem Me Deve ({receivables.filter((r) => r.status !== "PAID").length})
            </button>
            <button
              onClick={() => setActiveTab("NEW")}
              className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center space-x-1.5 ${
                activeTab === "NEW"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-500/20"
                  : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Nova Cobrança Pix / Recibo</span>
            </button>
          </div>
        </div>

        {/* CARDS RESUMO "QUEM ME DEVE" */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-rose-500 block">
                Clientes em Atraso
              </span>
              <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
                R$ {totals.overdue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[11px] text-slate-400">Cobrar hoje pelo WhatsApp</span>
            </div>
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
          </div>

          <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-500 block">
                A Receber no Prazo
              </span>
              <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
                R$ {totals.pending.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[11px] text-slate-400">Entra no fluxo projetado</span>
            </div>
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <Clock className="w-6 h-6" />
            </div>
          </div>

          <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-500 block">
                Total Recebido (Baixado)
              </span>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                R$ {totals.paid.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[11px] text-slate-400">Integrado ao Livro Caixa</span>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <Wallet className="w-6 h-6" />
            </div>
          </div>
        </div>

        {activeTab === "RECEIVABLES" ? (
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  Lista de Cobranças & Recibos Emitidos
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Envie o lembrete com código Pix no WhatsApp do cliente ou dê baixa em 1 clique quando receber.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "ALL", label: "Todas" },
                  { id: "OVERDUE", label: "Atrasadas" },
                  { id: "PENDING", label: "A Vencer" },
                  { id: "PAID", label: "Recebidas" },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setStatusFilter(f.id as any)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      statusFilter === f.id
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredReceivables.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <QrCode className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600" />
                <p className="text-base font-bold text-slate-700 dark:text-slate-300">
                  Nenhuma cobrança ou recibo nesta visualização.
                </p>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Crie uma cobrança com vencimento e Chave Pix para enviar ao seu cliente pelo WhatsApp e acompanhar quem te deve.
                </p>
                <button
                  onClick={() => setActiveTab("NEW")}
                  className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md"
                >
                  <Plus className="w-4 h-4" />
                  <span>Criar Primeira Cobrança Pix</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredReceivables.map((item) => {
                  const pixPayload = getItemPixPayload(item);
                  const waUrl = buildWhatsAppChargeUrl({
                    phone: item.client?.phone,
                    clientName: item.client?.name || "Cliente",
                    issuerName: issuerName || session.user.name || "MEI",
                    description: item.description,
                    amount: Number(item.amount),
                    dueDate: item.dueDate,
                    pixKey: item.pixKey || pixKey,
                    pixPayload,
                  });

                  return (
                    <div
                      key={item.id}
                      className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950 px-2.5 py-0.5 rounded-lg">
                            {item.receiptNumber}
                          </span>
                          <h3 className="text-sm font-black text-slate-900 dark:text-white">
                            {item.description}
                          </h3>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              item.status === "PAID"
                                ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400"
                                : item.status === "OVERDUE"
                                ? "bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400"
                                : "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400"
                            }`}
                          >
                            {item.status === "PAID"
                              ? "✓ Recebido"
                              : item.status === "OVERDUE"
                              ? "⚠ Atrasado"
                              : "⏳ A Receber"}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <span>👤 Cliente: <strong>{item.client?.name || "Avulso"}</strong></span>
                          {item.dueDate && (
                            <span>📅 Vencimento: <strong>{new Date(item.dueDate).toLocaleDateString("pt-BR")}</strong></span>
                          )}
                          <span className="text-slate-900 dark:text-white font-black text-sm">
                            R$ {Number(item.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {item.status !== "PAID" && (
                          <>
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Cobrar no WhatsApp</span>
                            </a>

                            <button
                              onClick={() => handleCopyPix(item)}
                              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 text-xs font-bold border border-indigo-200 dark:border-indigo-800 transition-all"
                            >
                              {copiedId === item.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>{copiedId === item.id ? "Pix Copiado!" : "Copiar Pix"}</span>
                            </button>

                            <button
                              onClick={() => handleMarkAsPaid(item)}
                              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold transition-all"
                              title="Dar baixa e lançar entrada no Livro Caixa"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Marcar Recebido</span>
                            </button>
                          </>
                        )}

                        <button
                          onClick={() => handleDownloadPDF(item)}
                          className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-300 transition-all"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Recibo PDF</span>
                        </button>

                        <button
                          onClick={() => handleDeleteReceivable(item.id)}
                          className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          title="Excluir"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* FORMULÁRIO DE NOVA COBRANÇA PIX / RECIBO */
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-6">
            <h2 className="text-lg font-black text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
              Registrar Nova Cobrança Pix ou Recibo Profissional
            </h2>

            <form onSubmit={handleCreateReceivable} className="space-y-6">
              {/* 1. Cliente e Serviço */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Cliente Tomador *
                  </label>
                  <select
                    value={selectedClientId}
                    onChange={(e) => setSelectedClientId(e.target.value)}
                    required
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  >
                    <option value="">Selecione um cliente cadastrado...</option>
                    {clients.map((cli) => (
                      <option key={cli.id} value={cli.id}>
                        {cli.name} {cli.phone ? `(${cli.phone})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Serviço do Catálogo (Opcional)
                  </label>
                  <select
                    value={selectedServiceId}
                    onChange={(e) => handleServiceChange(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  >
                    <option value="">Preenchimento manual...</option>
                    {services.map((srv) => (
                      <option key={srv.id} value={srv.id}>
                        {srv.name} (R$ {Number(srv.price).toFixed(2)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 2. Descrição, Valor e Vencimento */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Descrição do Serviço ou Venda *
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Manutenção elétrica / Pacote mensal..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Valor a Cobrar (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0,00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-black"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Data de Vencimento
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm"
                  />
                </div>
              </div>

              {/* 3. Chave Pix e Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Chave Pix para Gerar BR Code Copia e Cola
                  </label>
                  <input
                    type="text"
                    placeholder="CNPJ, CPF, E-mail ou Celular"
                    value={pixKey}
                    onChange={(e) => setPixKey(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Situação Inicial da Cobrança
                  </label>
                  <select
                    value={chargeStatus}
                    onChange={(e) => setChargeStatus(e.target.value as any)}
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-bold"
                  >
                    <option value="PENDING">⏳ A Receber (Cobrar por Pix / WhatsApp)</option>
                    <option value="PAID">✓ Já Recebido (Emitir apenas Recibo)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setActiveTab("RECEIVABLES")}
                  className="px-6 py-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="py-3.5 px-8 bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white font-bold text-sm rounded-xl transition-all shadow-lg shadow-indigo-500/25 disabled:opacity-50 flex items-center space-x-2"
                >
                  {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <QrCode className="w-5 h-5" />}
                  <span>{saving ? "Gerando..." : "Salvar Cobrança & Gerar Pix"}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </Layout>
  );
}
