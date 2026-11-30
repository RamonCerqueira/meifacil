'use client'

import { useState } from 'react'
import {
  Shield,
  Building2,
  Briefcase,
  Wallet,
  Receipt,
  Check,
  ChevronRight,
  Info,
  X,
  Sparkles,
  MessageCircle,
  KeyRound,
} from 'lucide-react'

interface MeiOnboardingProps {
  onComplete: () => void
}

const STEPS = [
  { id: 'welcome', title: 'Copiloto MEI', icon: Shield },
  { id: 'document', title: 'CNPJ & Perfil', icon: Building2 },
  { id: 'sector', title: 'Setor & Meta', icon: Briefcase },
  { id: 'cash', title: 'Caixa & Pix', icon: Wallet },
  { id: 'first_tx', title: '1º Lançamento', icon: Receipt },
]

export default function MeiOnboarding({ onComplete }: MeiOnboardingProps) {
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Step 1: CNPJ & Perfil
  const [cpfCnpj, setCpfCnpj] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [companyAddress, setCompanyAddress] = useState('')
  const [openingDate, setOpeningDate] = useState('')
  const [lookingUpCnpj, setLookingUpCnpj] = useState(false)

  // Step 2: Setor, Meta Mensal e Canal de Aquisição
  const [sector, setSector] = useState<'SERVICE' | 'COMMERCE' | 'INDUSTRY' | 'TRANSPORT'>('SERVICE')
  const [monthlyGoal, setMonthlyGoal] = useState('6000')
  const [acquisitionChannel, setAcquisitionChannel] = useState('Instagram / TikTok')

  // Step 3: Saldo Inicial, Chave Pix e WhatsApp Opt-in (LGPD)
  const [initialBalance, setInitialBalance] = useState('500')
  const [pixKey, setPixKey] = useState('')
  const [whatsappPhone, setWhatsappPhone] = useState('')
  const [whatsappOptIn, setWhatsappOptIn] = useState(true)

  // Step 4: Primeira Receita ou Despesa (Ativação Imediata)
  const [firstTxType, setFirstTxType] = useState<'INCOME' | 'EXPENSE'>('INCOME')
  const [firstTxDesc, setFirstTxDesc] = useState('Serviço / Venda Inicial')
  const [firstTxAmount, setFirstTxAmount] = useState('350')

  const formatCpfCnpj = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, 14)
    if (digits.length <= 11) {
      return digits
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
    }
    return digits
      .replace(/^(\d{2})(\d)/, '$1.$2')
      .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1/$2')
      .replace(/(\d{4})(\d)/, '$1-$2')
  }

  const lookupCnpjAutomatic = async (clean: string) => {
    if (clean.length !== 14) return
    try {
      setLookingUpCnpj(true)
      const response = await fetch(`/api/gov/cnpj?cnpj=${clean}`)
      if (response.ok) {
        const company = await response.json()
        setCompanyName(company.razaoSocial || company.nomeFantasia || '')
        setCompanyAddress(company.addressFull || '')
        if (company.dataAbertura) setOpeningDate(company.dataAbertura)
        if (!pixKey) setPixKey(clean)
      }
    } catch {
      // ignore network error
    } finally {
      setLookingUpCnpj(false)
    }
  }

  const handleNext = async () => {
    const clean = cpfCnpj.replace(/\D/g, '')
    if (step === 1) {
      if (clean.length !== 11 && clean.length !== 14) {
        setError('Informe um CPF válido (11 dígitos) ou CNPJ MEI (14 dígitos).')
        return
      }
      if (clean.length === 14 && !companyName) {
        await lookupCnpjAutomatic(clean)
      }
    }

    if (step === STEPS.length - 1) {
      await handleFinish()
      return
    }

    setError('')
    setStep((s) => s + 1)
  }

  const handleFinish = async () => {
    try {
      setSaving(true)
      setError('')
      const clean = cpfCnpj.replace(/\D/g, '')

      // 1. Salva dados completos do MEI, saldo inicial, meta, Pix e opt-in WhatsApp
      const res = await fetch('/api/user/issuer-info', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cpfCnpj: clean,
          issuerName: companyName || undefined,
          issuerAddress: companyAddress || undefined,
          defaultSector: sector,
          openingDate: openingDate || null,
          initialBalance: parseFloat(initialBalance) || 0,
          monthlyGoal: parseFloat(monthlyGoal) || 6750,
          pixKey: pixKey || clean,
          whatsappPhone,
          whatsappOptIn,
          acquisitionChannel,
          onboardingCompleted: true,
        }),
      })

      if (!res.ok) {
        const d = await res.json()
        setError(d.error || 'Erro ao salvar perfil. Tente novamente.')
        return
      }

      // 2. Cria primeira receita/despesa caso preenchida para garantir ativação no Dia 1
      const parsedFirstAmt = parseFloat(firstTxAmount)
      if (firstTxDesc.trim() && parsedFirstAmt > 0) {
        await fetch('/api/transactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: firstTxType,
            amount: parsedFirstAmt,
            description: firstTxDesc.trim(),
            date: new Date(),
            category: 'Ativação Inicial',
            businessSector: sector,
            isPersonal: false,
          }),
        })
      }

      // 3. Registra evento de funil de produto
      await fetch('/api/metrics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'ONBOARDING_COMPLETED',
          channel: acquisitionChannel,
          metadata: { sector, monthlyGoal, hasFirstTx: parsedFirstAmt > 0 },
        }),
      })

      onComplete()
    } catch {
      setError('Erro de conexão. Verifique sua internet.')
    } finally {
      setSaving(false)
    }
  }

  const progress = (step / (STEPS.length - 1)) * 100

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl w-full max-w-xl overflow-hidden relative">
        <button
          onClick={onComplete}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors z-10"
          title="Fechar e configurar mais tarde"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Progress bar */}
        <div className="h-1.5 bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full bg-gradient-to-r from-indigo-600 to-purple-600 transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Step indicators */}
        <div className="flex items-center justify-center space-x-1.5 px-6 pt-5 pb-2">
          {STEPS.map((s, i) => (
            <div key={s.id} className="flex items-center">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                  i < step
                    ? 'bg-emerald-500 text-white'
                    : i === step
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                }`}
              >
                {i < step ? <Check className="w-3.5 h-3.5" /> : i + 1}
              </div>
              {i < STEPS.length - 1 && (
                <div className={`w-6 h-0.5 mx-1 ${i < step ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-700'}`} />
              )}
            </div>
          ))}
        </div>

        {/* Content */}
        <div className="px-6 sm:px-8 py-5 min-h-[340px] flex flex-col justify-center">
          {step === 0 && (
            <div className="text-center space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center mx-auto shadow-lg shadow-indigo-500/30">
                <Sparkles className="w-8 h-8 text-white" />
              </div>
              <div>
                <span className="px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 text-[11px] font-black uppercase tracking-wider">
                  O Copiloto Financeiro do MEI
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-2">
                  Saiba quanto pode gastar, cobrar e faturar sem se enrolar com imposto
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                  Em menos de 2 minutos vamos buscar seu CNPJ, definir sua meta mensal, separar seu caixa pessoal do negócio e liberar seu painel <strong>“Quanto posso gastar hoje?”</strong>.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                {[
                  { emoji: '⚡', label: 'Quanto posso gastar hoje?' },
                  { emoji: '📲', label: 'Cobrança Pix & WhatsApp' },
                  { emoji: '🛡️', label: 'Alerta de Teto e Caixa p/ DAS' },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900"
                  >
                    <p className="text-lg mb-1">{item.emoji}</p>
                    <p className="font-bold text-indigo-800 dark:text-indigo-300 leading-tight">{item.label}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-black text-slate-900 dark:text-white">
                  1. Confirme seu CNPJ MEI ou CPF
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Ao digitar os 14 dígitos do CNPJ, preenchemos automaticamente sua Razão Social e abertura.
                </p>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  CNPJ MEI (14 dígitos) ou CPF (11 dígitos) *
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={cpfCnpj}
                    onChange={(e) => {
                      const formatted = formatCpfCnpj(e.target.value)
                      setCpfCnpj(formatted)
                      setError('')
                      const digits = formatted.replace(/\D/g, '')
                      if (digits.length === 14) lookupCnpjAutomatic(digits)
                    }}
                    placeholder="00.000.000/0001-00"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-base font-bold tracking-wider"
                  />
                </div>
                {lookingUpCnpj && (
                  <p className="text-xs font-semibold text-indigo-600 animate-pulse">
                    Consultando base pública do CNPJ...
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Nome / Razão Social
                  </label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Ex: Silva Serviços MEI"
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Data de Abertura do CNPJ
                  </label>
                  <input
                    type="date"
                    value={openingDate}
                    onChange={(e) => setOpeningDate(e.target.value)}
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>
              {error && <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{error}</p>}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-black text-slate-900 dark:text-white">
                  2. Setor Fiscal e Meta de Faturamento
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Define sua alíquota de lucro isento no IRPF e sua meta mensal (limite médio MEI: R$ 6.750/mês).
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { value: 'SERVICE', label: 'Serviços (ISS)', detail: '32% Isenção IRPF' },
                  { value: 'COMMERCE', label: 'Comércio (ICMS)', detail: '8% Isenção IRPF' },
                  { value: 'INDUSTRY', label: 'Indústria', detail: '8% Isenção IRPF' },
                  { value: 'TRANSPORT', label: 'Transporte', detail: '16% Isenção IRPF' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSector(opt.value as any)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      sector === opt.value
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 ring-2 ring-indigo-500'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50'
                    }`}
                  >
                    <p className="font-bold text-xs text-slate-900 dark:text-white">{opt.label}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{opt.detail}</p>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Meta de Faturamento Mensal (R$)
                  </label>
                  <input
                    type="number"
                    step="100"
                    value={monthlyGoal}
                    onChange={(e) => setMonthlyGoal(e.target.value)}
                    placeholder="6000"
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-black"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Como conheceu o MEI Fácil?
                  </label>
                  <select
                    value={acquisitionChannel}
                    onChange={(e) => setAcquisitionChannel(e.target.value)}
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium"
                  >
                    <option value="Instagram / TikTok">Instagram / TikTok</option>
                    <option value="Indicação de Amigo MEI">Indicação de outro MEI</option>
                    <option value="Parceiro / Contador">Contador / Sebrae</option>
                    <option value="Google / Calculadora">Calculadora Gratuita / Google</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-black text-slate-900 dark:text-white">
                  3. Saldo Inicial, Pix e Alertas WhatsApp
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Usamos seu saldo atual para calcular quanto você pode gastar hoje sem faltar dinheiro para o DAS.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Saldo Disponível no Caixa PJ Hoje (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={initialBalance}
                    onChange={(e) => setInitialBalance(e.target.value)}
                    placeholder="0,00"
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-black text-emerald-600"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center space-x-1">
                    <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Sua Chave Pix (p/ Cobrar Clientes)</span>
                  </label>
                  <input
                    type="text"
                    value={pixKey}
                    onChange={(e) => setPixKey(e.target.value)}
                    placeholder="CNPJ, Celular, E-mail ou Aleatória"
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center space-x-1">
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-500" />
                  <span>WhatsApp para Resumo Semanal de Caixa e DAS</span>
                </label>
                <input
                  type="tel"
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  placeholder="(11) 99999-9999"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
                <label className="flex items-start space-x-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={whatsappOptIn}
                    onChange={(e) => setWhatsappOptIn(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>
                    Aceito receber o resumo semanal (“Quanto recebi, quem me deve e vencimento do DAS”) no WhatsApp conforme a LGPD.
                  </span>
                </label>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-black text-slate-900 dark:text-white">
                  4. Registre seu Primeiro Lançamento
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Comece com seu dashboard vivo! Lance uma venda recente ou despesa do negócio.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setFirstTxType('INCOME')}
                  className={`py-2 rounded-lg text-xs font-black transition-all ${
                    firstTxType === 'INCOME'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  + Receita (Entrada)
                </button>
                <button
                  type="button"
                  onClick={() => setFirstTxType('EXPENSE')}
                  className={`py-2 rounded-lg text-xs font-black transition-all ${
                    firstTxType === 'EXPENSE'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  - Despesa (Saída)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Descrição
                  </label>
                  <input
                    type="text"
                    value={firstTxDesc}
                    onChange={(e) => setFirstTxDesc(e.target.value)}
                    placeholder="Ex: Serviço prestado via Pix"
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Valor (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={firstTxAmount}
                    onChange={(e) => setFirstTxAmount(e.target.value)}
                    placeholder="350,00"
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-black"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-xs text-indigo-800 dark:text-indigo-300 flex items-start space-x-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Ao concluir, seu painel <strong>Quanto posso gastar hoje</strong> e o fluxo projetado de 30/60/90 dias serão ativados imediatamente.
                </span>
              </div>
              {error && <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{error}</p>}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 sm:px-8 py-4 border-t border-slate-100 dark:border-slate-800">
          <button
            onClick={() => (step > 0 ? setStep((s) => s - 1) : undefined)}
            disabled={step === 0}
            className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-0 transition-all"
          >
            Voltar
          </button>

          <button
            onClick={handleNext}
            disabled={saving}
            className="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 transition-all shadow-md shadow-indigo-500/20 flex items-center space-x-2"
          >
            <span>
              {saving
                ? 'Ativando Copiloto...'
                : step === STEPS.length - 1
                ? 'Concluir e Abrir Copiloto'
                : 'Continuar'}
            </span>
            {!saving && <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  )
}
