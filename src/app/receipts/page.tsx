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
  Plus,
  Trash2,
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
      alert("Selecione o cliente tomador, histórico e valor.");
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
          if (confirm(`${err.error}\n\nDeseja acessar o módulo de licenciamento PRO agora?`)) {
            router.push("/plans");
          }
        } else {
          alert(err.error || "Erro ao registrar título.");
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
    if (!confirm("Confirma a exclusão deste título da carteira de recebíveis?")) return;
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
      alert("Configure sua Chave Pix em Parâmetros & NFS-e para gerar o código BR Code EMV.");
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
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6f9] dark:bg-[#0b0f19]">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent" />
      </div>
    );
  }

  if (!session) return null;

  return (
    <Layout>
      <div className="space-y-6">
        {/* CABEÇALHO CORPORATIVO */}
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <FileCheck2 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                Gestão de Contas a Receber, Liquidação Pix & Recibos
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Controle de carteira de títulos, geração de payload EMV Banco Central (Pix Copia e Cola) e baixa automática no Livro Caixa.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setActiveTab("RECEIVABLES")}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === "RECEIVABLES"
                  ? "bg-slate-900 dark:bg-blue-600 text-white"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              Carteira de Títulos ({receivables.filter((r) => r.status !== "PAID").length})
            </button>
            <button
              onClick={() => setActiveTab("NEW")}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center space-x-1.5 ${
                activeTab === "NEW"
                  ? "bg-blue-600 text-white"
                  : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700"
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Emitir Título / Recibo</span>
            </button>
          </div>
        </div>

        {/* POSIÇÃO DA CARTEIRA DE RECEBÍVEIS */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 block">
              Títulos Vencidos (Inadimplência)
            </span>
            <p className="text-2xl font-mono font-bold text-rose-700 dark:text-rose-400 mt-1 tabular-nums">
              R$ {totals.overdue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </p>
            <span className="text-[11px] text-slate-500">Acionar cobrança via WhatsApp</span>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 block">
              A Vencer (Carteira Normal)
            </span>
            <p className="text-2xl font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              R$ {totals.pending.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </p>
            <span className="text-[11px] text-slate-500">Provisionado no fluxo de caixa</span>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 block">
              Liquidado & Escriturado
            </span>
            <p className="text-2xl font-mono font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
              R$ {totals.paid.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </p>
            <span className="text-[11px] text-slate-500">Conciliado no Livro Caixa PJ</span>
          </div>
        </div>

        {activeTab === "RECEIVABLES" ? (
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Relação de Títulos e Documentos de Cobrança
                </h2>
              </div>

              <div className="flex flex-wrap gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                {[
                  { id: "ALL", label: "Todos" },
                  { id: "OVERDUE", label: "Vencidos" },
                  { id: "PENDING", label: "A Vencer" },
                  { id: "PAID", label: "Liquidados" },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setStatusFilter(f.id as any)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                      statusFilter === f.id
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredReceivables.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Nenhum título localizado sob o filtro selecionado.
                </p>
                <button
                  onClick={() => setActiveTab("NEW")}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Emitir Novo Título / Recibo</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4">Nº Documento</th>
                      <th className="py-3 px-4">Tomador / Cliente</th>
                      <th className="py-3 px-4">Histórico</th>
                      <th className="py-3 px-4">Vencimento</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Valor (R$)</th>
                      <th className="py-3 px-4 text-right">Operações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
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
                        <tr
                          key={item.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3 px-4 font-mono font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {item.receiptNumber}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                            {item.client?.name || "Tomador Avulso"}
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                            {item.description}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                            {item.dueDate
                              ? new Date(item.dueDate).toLocaleDateString("pt-BR")
                              : "À Vista"}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                                item.status === "PAID"
                                  ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                                  : item.status === "OVERDUE"
                                  ? "bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800"
                                  : "bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800"
                              }`}
                            >
                              {item.status === "PAID"
                                ? "Liquidado"
                                : item.status === "OVERDUE"
                                ? "Vencido"
                                : "Em Aberto"}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap tabular-nums">
                            R$ {Number(item.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {item.status !== "PAID" && (
                                <>
                                  <a
                                    href={waUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-2.5 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-semibold inline-flex items-center space-x-1"
                                    title="Notificar Tomador via WhatsApp com Pix"
                                  >
                                    <MessageCircle className="w-3 h-3" />
                                    <span>Notificar</span>
                                  </a>

                                  <button
                                    onClick={() => handleCopyPix(item)}
                                    className="px-2.5 py-1.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 text-[11px] font-semibold border border-slate-300 dark:border-slate-700 inline-flex items-center space-x-1"
                                    title="Copiar BR Code Pix"
                                  >
                                    {copiedId === item.id ? (
                                      <Check className="w-3 h-3 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3 h-3" />
                                    )}
                                    <span>{copiedId === item.id ? "Copiado" : "Pix"}</span>
                                  </button>

                                  <button
                                    onClick={() => handleMarkAsPaid(item)}
                                    className="px-2.5 py-1.5 rounded bg-slate-900 dark:bg-blue-600 text-white text-[11px] font-semibold inline-flex items-center space-x-1"
                                    title="Liquidar título e escriturar receita no Livro Caixa"
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>Baixar</span>
                                  </button>
                                </>
                              )}

                              <button
                                onClick={() => handleDownloadPDF(item)}
                                className="px-2.5 py-1.5 rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-[11px] font-semibold inline-flex items-center space-x-1 hover:bg-slate-50"
                                title="Emitir Recibo PDF"
                              >
                                <Download className="w-3 h-3" />
                                <span>PDF</span>
                              </button>

                              <button
                                onClick={() => handleDeleteReceivable(item.id)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                                title="Excluir Título"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          /* FORMULÁRIO DE EMISSÃO DE TÍTULO / RECIBO */
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-6">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
              Emissão de Título a Receber & Recibo Fiscal
            </h2>

            <form onSubmit={handleCreateReceivable} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Cliente / Tomador do Serviço *
                  </label>
                  <select
                    value={selectedClientId}
                    onChange={(e) => setSelectedClientId(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  >
                    <option value="">Selecione o tomador cadastrado...</option>
                    {clients.map((cli) => (
                      <option key={cli.id} value={cli.id}>
                        {cli.name} {cli.phone ? `(${cli.phone})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Item do Catálogo de Serviços (Opcional)
                  </label>
                  <select
                    value={selectedServiceId}
                    onChange={(e) => handleServiceChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  >
                    <option value="">Especificação manual...</option>
                    {services.map((srv) => (
                      <option key={srv.id} value={srv.id}>
                        {srv.name} (R$ {Number(srv.price).toFixed(2)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Discriminação do Serviço / Operação *
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Prestação de serviços técnicos ref. competência..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Valor Líquido (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0,00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Data de Vencimento
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Chave Pix Favorecida (Padrão EMV Banco Central)
                  </label>
                  <input
                    type="text"
                    placeholder="CNPJ, CPF, E-mail ou Telefone"
                    value={pixKey}
                    onChange={(e) => setPixKey(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Estágio de Liquidação
                  </label>
                  <select
                    value={chargeStatus}
                    onChange={(e) => setChargeStatus(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-semibold"
                  >
                    <option value="PENDING">Em Aberto (Gerar Cobrança Pix)</option>
                    <option value="PAID">Liquidado (Emitir Recibo de Quitação)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveTab("RECEIVABLES")}
                  className="px-5 py-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="py-2.5 px-6 bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-semibold text-xs rounded-lg transition-colors disabled:opacity-50 flex items-center space-x-2"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <QrCode className="w-4 h-4" />}
                  <span>{saving ? "Processando..." : "Registrar Título & Gerar BR Code"}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </Layout>
  );
}
