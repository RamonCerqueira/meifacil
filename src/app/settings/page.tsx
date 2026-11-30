"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Layout from "@/components/Layout";
import { LogoUpload } from "@/components/LogoUpload";
import { PlanUpgradeCard } from "@/components/PlanUpgradeCard";
import { formatCpfCnpj } from "@/lib/validations";
import {
  Building2,
  RefreshCw,
  CheckCircle2,
  Search,
  ExternalLink,
  Save,
  FileText,
  ShieldCheck,
  KeyRound,
  MessageCircle,
  Wallet,
  Settings2,
} from "lucide-react";

export default function SettingsPage() {
  const { data: session, status, update } = useSession();
  const router = useRouter();

  const [cnpjInput, setCnpjInput] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [openingDate, setOpeningDate] = useState("");
  const [sector, setSector] = useState<"SERVICE" | "COMMERCE" | "INDUSTRY" | "TRANSPORT">("SERVICE");
  const [initialBalance, setInitialBalance] = useState("0");
  const [monthlyGoal, setMonthlyGoal] = useState("6750");
  const [pixKey, setPixKey] = useState("");
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [whatsappOptIn, setWhatsappOptIn] = useState(false);

  // NFS-e Nacional Configurável (Credenciamento Técnico Oficial)
  const [nfseEnvironment, setNfseEnvironment] = useState("HOMOLOGACAO");
  const [nfseMunicipalityCode, setNfseMunicipalityCode] = useState("");
  const [nfseCredenciado, setNfseCredenciado] = useState(false);

  const [searchingGov, setSearchingGov] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    } else if (status === "authenticated") {
      loadUserData();
    }
  }, [status, router]);

  const loadUserData = async () => {
    try {
      const res = await fetch("/api/user/issuer-info");
      if (res.ok) {
        const data = await res.json();
        if (!data) return;
        if (data.issuerName || data.name) setName(data.issuerName || data.name);
        if (data.issuerDocument || data.cpfCnpj)
          setCnpjInput(formatCpfCnpj(data.issuerDocument || data.cpfCnpj));
        if (data.issuerAddress) setAddress(data.issuerAddress);
        if (data.openingDate)
          setOpeningDate(new Date(data.openingDate).toISOString().slice(0, 10));
        if (data.defaultSector) setSector(data.defaultSector);
        if (data.initialBalance !== undefined) setInitialBalance(String(data.initialBalance));
        if (data.monthlyGoal !== undefined && data.monthlyGoal > 0)
          setMonthlyGoal(String(data.monthlyGoal));
        if (data.pixKey) setPixKey(data.pixKey);
        if (data.whatsappPhone) setWhatsappPhone(data.whatsappPhone);
        if (data.whatsappOptIn !== undefined) setWhatsappOptIn(Boolean(data.whatsappOptIn));
        if (data.nfseEnvironment) setNfseEnvironment(data.nfseEnvironment);
        if (data.nfseMunicipalityCode) setNfseMunicipalityCode(data.nfseMunicipalityCode);
        if (data.nfseCredenciado !== undefined) setNfseCredenciado(Boolean(data.nfseCredenciado));
      }
    } catch (err) {
      console.error("Erro ao carregar dados do usuário:", err);
    }
  };

  const handleGovSync = async () => {
    const cleanCnpj = cnpjInput.replace(/\D/g, "");
    if (!cleanCnpj || cleanCnpj.length !== 14) {
      alert("Por favor, informe um CNPJ válido com 14 dígitos.");
      return;
    }

    try {
      setSearchingGov(true);
      setSyncStatus(null);

      const res = await fetch(`/api/gov/cnpj?cnpj=${cleanCnpj}`);
      if (!res.ok) {
        throw new Error("Não foi possível obter os dados públicos do CNPJ");
      }

      const data = await res.json();
      setName(data.razaoSocial || data.nomeFantasia);
      setAddress(
        data.addressFull ||
          `${data.logradouro}, ${data.numero} - ${data.bairro}, ${data.municipio}/${data.uf}`
      );
      setOpeningDate(data.dataAbertura);
      if (!pixKey) setPixKey(cleanCnpj);

      setSyncStatus(`✓ Dados públicos do CNPJ consultados (${data.situacaoCadastral})`);
    } catch (err) {
      console.error("Erro na consulta CNPJ:", err);
      alert("Não foi possível consultar o CNPJ agora. Preencha manualmente.");
    } finally {
      setSearchingGov(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await fetch("/api/user/issuer-info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          document: cnpjInput.replace(/\D/g, ""),
          address,
          openingDate,
          defaultSector: sector,
          initialBalance: parseFloat(initialBalance) || 0,
          monthlyGoal: parseFloat(monthlyGoal) || 6750,
          pixKey,
          whatsappPhone,
          whatsappOptIn,
          nfseEnvironment,
          nfseMunicipalityCode,
          nfseCredenciado,
        }),
      });

      if (res.ok) {
        await update();
        alert("Configurações do seu Copiloto MEI salvas com sucesso!");
      } else {
        const d = await res.json();
        alert(d.error || "Erro ao salvar informações.");
      }
    } catch (err) {
      console.error("Erro ao salvar dados:", err);
    } finally {
      setSaving(false);
    }
  };

  if (status === "loading") {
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
                <Building2 className="w-6 h-6" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                Meu CNPJ MEI, Pix & Integração NFS-e
              </h1>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
              Configure os parâmetros do seu Copiloto Financeiro, chave Pix para cobrança, alertas WhatsApp e credenciamento técnico da NFS-e Nacional.
            </p>
          </div>
        </div>

        {/* PLANO & ASSINATURA */}
        <PlanUpgradeCard />

        {/* 1. BUSCA INTELIGENTE DE DADOS PÚBLICOS DO CNPJ */}
        <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-indigo-900 via-slate-900 to-purple-950 text-white shadow-xl border border-indigo-900/50 relative overflow-hidden space-y-4">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h2 className="text-lg font-black tracking-wide text-white">
              Consulta Cadastral Automática do CNPJ
            </h2>
          </div>

          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
            Consulte razão social, data de abertura e endereço na base pública do CNPJ. Esta consulta utiliza dados públicos oficiais e não simula autenticação restrita Gov.br.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="00.000.000/0001-00"
                value={cnpjInput}
                onChange={(e) => setCnpjInput(formatCpfCnpj(e.target.value))}
                className="w-full px-4 py-3.5 rounded-xl bg-white/10 border border-white/20 text-white placeholder-slate-400 focus:ring-2 focus:ring-emerald-400 focus:outline-none text-sm font-bold tracking-wider"
              />
            </div>

            <button
              onClick={handleGovSync}
              disabled={searchingGov}
              className="py-3.5 px-6 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-bold text-sm shadow-lg shadow-emerald-500/25 active:scale-95 transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              {searchingGov ? (
                <RefreshCw className="w-5 h-5 animate-spin" />
              ) : (
                <Search className="w-5 h-5" />
              )}
              <span>{searchingGov ? "Consultando..." : "Consultar CNPJ"}</span>
            </button>
          </div>

          {syncStatus && (
            <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center space-x-2 mt-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{syncStatus}</span>
            </div>
          )}
        </div>

        {/* 2. FORMULÁRIO COMPLETO: IDENTIDADE MEI + CAIXA + PIX + WHATSAPP + NFS-E */}
        <form onSubmit={handleSave} className="space-y-8">
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-6">
            <h2 className="text-lg font-black text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
              Dados Cadastrais & Parâmetros Financeiros do Copiloto
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Razão Social / Nome da Empresa *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Nome oficial no CNPJ"
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Data de Abertura do CNPJ (Cálculo de Teto Proporcional)
                </label>
                <input
                  type="date"
                  value={openingDate}
                  onChange={(e) => setOpeningDate(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Setor Principal de Atuação (Isenção IRPF)
                </label>
                <select
                  value={sector}
                  onChange={(e) => setSector(e.target.value as any)}
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-medium"
                >
                  <option value="SERVICE">Serviços (32% Isenção de IRPF)</option>
                  <option value="COMMERCE">Comércio (8% Isenção de IRPF)</option>
                  <option value="INDUSTRY">Indústria (8% Isenção de IRPF)</option>
                  <option value="TRANSPORT">Transporte (16% Isenção de IRPF)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Endereço Comercial Completo *
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  required
                  placeholder="Rua, número, bairro, cidade - UF"
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm"
                />
              </div>
            </div>

            {/* Parâmetros de Caixa, Pix e WhatsApp */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center space-x-1">
                  <Wallet className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Saldo Inicial de Caixa PJ (R$)</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-black"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Meta Mensal de Faturamento (R$)
                </label>
                <input
                  type="number"
                  step="100"
                  value={monthlyGoal}
                  onChange={(e) => setMonthlyGoal(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-black"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center space-x-1">
                  <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Chave Pix Oficial p/ Cobranças</span>
                </label>
                <input
                  type="text"
                  value={pixKey}
                  onChange={(e) => setPixKey(e.target.value)}
                  placeholder="CNPJ, Celular ou E-mail"
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-mono"
                />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1 flex items-center space-x-1.5">
                  <MessageCircle className="w-4 h-4 text-emerald-500" />
                  <span>WhatsApp p/ Resumo Semanal Automático</span>
                </label>
                <input
                  type="tel"
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  placeholder="(11) 99999-9999"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm"
                />
              </div>
              <label className="flex items-start space-x-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={whatsappOptIn}
                  onChange={(e) => setWhatsappOptIn(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-indigo-600"
                />
                <span>
                  <strong>Consentimento LGPD Ativo:</strong> Autorizo o envio do resumo semanal (“Quanto recebi, quem me deve, saldo p/ dia 20 e vencimento do DAS”) para meu WhatsApp.
                </span>
              </label>
            </div>
          </div>

          {/* 3. CONEXÃO CONFIGURÁVEL NFS-E NACIONAL (PADRÃO GOV.BR / PAINEL DO CONTRIBUINTE) */}
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <Settings2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  Configuração de Integração — NFS-e Nacional (Padrão ADN)
                </h2>
              </div>
              <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                Conexão Configurável (Requer Credenciamento Oficial)
              </span>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Para MEIs prestadores de serviço para Pessoa Jurídica (CNPJ), a emissão da NFS-e Nacional é obrigatória. A transmissão via API para o Ambiente de Dados Nacional (ADN) exige credenciamento prévio e certificado digital (e-CNPJ/Gov.br) no <strong>Painel do Contribuinte NFS-e</strong>. Enquanto não credenciado, utilize o atalho direto ao Emissor Público Nacional abaixo.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Ambiente da API NFS-e Nacional
                </label>
                <select
                  value={nfseEnvironment}
                  onChange={(e) => setNfseEnvironment(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-bold"
                >
                  <option value="HOMOLOGACAO">Produção Restrita (Homologação ADN)</option>
                  <option value="PRODUCAO">Produção Oficial (Requer e-CNPJ)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Código IBGE do Município Emissor
                </label>
                <input
                  type="text"
                  value={nfseMunicipalityCode}
                  onChange={(e) => setNfseMunicipalityCode(e.target.value)}
                  placeholder="Ex: 3550308 (São Paulo)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono"
                />
              </div>

              <div className="flex items-end pb-1">
                <label className="flex items-center space-x-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={nfseCredenciado}
                    onChange={(e) => setNfseCredenciado(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  <span>CNPJ já credenciado no Painel NFS-e</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto py-3.5 px-8 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-sm rounded-xl transition-all shadow-lg shadow-indigo-500/25 active:scale-95 flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? "Salvando..." : "Salvar Todas as Configurações"}</span>
              </button>
            </div>
          </div>
        </form>

        {/* 4. LOGO PARA RECIBOS */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <LogoUpload />
        </div>

        {/* 5. ATALHOS OFICIAIS GOV.BR / NFS-E */}
        <div className="p-6 sm:p-8 rounded-3xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-4">
          <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center space-x-2">
            <ExternalLink className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <span>Portais Fiscais Oficiais do Gov.br</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <a
              href="https://www.nfse.gov.br/emissornacional"
              target="_blank"
              rel="noopener noreferrer"
              className="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 hover:border-indigo-500 transition-all flex items-start space-x-3 group"
            >
              <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-1">
                  <span>Portal NFS-e Nacional (Emissor Web)</span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Emissão oficial gratuita de Nota Fiscal de Serviço Eletrônica e Painel de Credenciamento.
                </p>
              </div>
            </a>

            <a
              href="https://www8.receita.fazenda.gov.br/SimplesNacional/Aplicacoes/ATSPO/pgmei.app/Identificacao"
              target="_blank"
              rel="noopener noreferrer"
              className="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 hover:border-emerald-500 transition-all flex items-start space-x-3 group"
            >
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-1">
                  <span>PGMEI (Emissão do DAS)</span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Gerador oficial do boleto mensal do imposto DAS-SIMEI da Receita Federal.
                </p>
              </div>
            </a>
          </div>
        </div>
      </div>
    </Layout>
  );
}
