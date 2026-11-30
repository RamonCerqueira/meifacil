'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { signIn } from 'next-auth/react'
import { useTheme } from 'next-themes'
import {
  Eye,
  EyeOff,
  User,
  Building,
  Mail,
  Lock,
  Loader2,
  Sun,
  Moon,
  ShieldCheck,
  TrendingUp,
  FileText,
  Calculator,
  CheckCircle2,
  Landmark,
} from 'lucide-react'
import { loginSchema, registerSchema, formatCpfCnpj } from '../lib/validations'

interface AuthPageProps {
  mode: 'login' | 'register'
  onBack: () => void
  onSuccess: () => void
}

export default function AuthPage({ mode, onSuccess }: AuthPageProps) {
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)
  const [documentType, setDocumentType] = useState<'cpf' | 'cnpj'>('cpf')
  const [calcMonthlyRev, setCalcMonthlyRev] = useState<string>('5800')
  const [calcFixedCost, setCalcFixedCost] = useState<string>('1400')
  const { theme, setTheme } = useTheme()

  const schema = mode === 'login' ? loginSchema : registerSchema
  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
  } = useForm<any>({
    resolver: zodResolver(schema),
  })

  const watchDocument = watch('cpfCnpj', '')

  const handleDocumentChange = (value: string) => {
    if (mode === 'login' && /[a-zA-Z@]/.test(value)) {
      setValue('cpfCnpj', value)
      return
    }
    const cleaned = value.replace(/[^\d]/g, '')
    if (cleaned.length <= 11) {
      setDocumentType('cpf')
    } else {
      setDocumentType('cnpj')
    }
    const formatted = formatCpfCnpj(value)
    setValue('cpfCnpj', formatted)
  }

  const onSubmit = async (data: any) => {
    setIsLoading(true)
    try {
      if (mode === 'login') {
        const result = await signIn('credentials', {
          cpfCnpj: data.cpfCnpj,
          password: data.password,
          redirect: false,
        })

        if (result?.error) {
          throw new Error('Credenciais inválidas. Verifique seu E-mail/CPF/CNPJ e senha.')
        }

        if (result?.ok) {
          onSuccess()
        }
      } else {
        const response = await fetch('/api/auth/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(data),
        })

        if (!response.ok) {
          const errorData = await response.json()
          throw new Error(errorData.message || 'Erro no credenciamento')
        }

        const loginResult = await signIn('credentials', {
          cpfCnpj: data.cpfCnpj,
          password: data.password,
          redirect: false,
        })

        if (loginResult?.ok) {
          onSuccess()
        }
      }
    } catch (error) {
      console.error('Erro na autenticação:', error)
      alert(error instanceof Error ? error.message : 'Erro na autenticação')
    } finally {
      setIsLoading(false)
    }
  }

  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true)
    try {
      await signIn('google', { callbackUrl: '/' })
    } catch (error) {
      console.error('Erro no login com Google:', error)
    } finally {
      setIsGoogleLoading(false)
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#f4f6f9] dark:bg-[#0b0f19] flex flex-col lg:flex-row font-sans antialiased">
      {/* PAINEL INSTITUCIONAL ESQUERDO (ENTERPRISE ERP) */}
      <div className="lg:w-7/12 bg-[#0f172a] text-slate-200 p-8 lg:p-14 flex flex-col justify-between border-r border-slate-800">
        {/* Top Institutional Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-6">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white font-black text-sm tracking-tighter">
              MF
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-base font-bold tracking-tight text-white">
                  MEI FÁCIL ENTERPRISE
                </span>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-800 text-blue-400 border border-slate-700">
                  SIMEI / LC 123
                </span>
              </div>
              <span className="text-xs text-slate-400 block">
                Plataforma Integrada de Escrituração, Tesouraria e Conformidade Fiscal
              </span>
            </div>
          </div>
        </div>

        {/* Central Value Proposition & Financial Simulator */}
        <div className="my-10 lg:my-0 max-w-2xl space-y-6">
          <div className="inline-flex items-center space-x-2 bg-slate-900 border border-slate-800 text-slate-300 text-xs font-medium px-3 py-1.5 rounded-md">
            <Landmark className="w-3.5 h-3.5 text-blue-400" />
            <span>Governança Financeira e Contábil para Microempreendedores</span>
          </div>

          <h1 className="text-2xl lg:text-4xl font-bold text-white leading-snug tracking-tight">
            Controle de Fluxo de Caixa, Separação Patrimonial PF/PJ e Conformidade Fiscal SIMEI.
          </h1>

          <p className="text-slate-400 text-sm leading-relaxed">
            Gerencie contas a receber com liquidação via Pix (EMV Banco Central), conciliação de extratos bancários OFX/CSV, apuração de lucro isento no IRPF e monitoramento preventivo de desenquadramento.
          </p>

          {/* Simulador Técnico de Enquadramento e Liquidez */}
          <div className="p-5 rounded-xl bg-[#0b1120] border border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center space-x-2">
                <Calculator className="w-4 h-4 text-blue-400" />
                <span>Simulador Técnico de Enquadramento & Pró-Labore</span>
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                Limite Anual: R$ 81.000,00
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Receita Bruta Mensal Estimada (R$)
                </label>
                <input
                  type="number"
                  value={calcMonthlyRev}
                  onChange={(e) => setCalcMonthlyRev(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono font-bold text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Despesas Operacionais PJ / Mês (R$)
                </label>
                <input
                  type="number"
                  value={calcFixedCost}
                  onChange={(e) => setCalcFixedCost(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono font-bold text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {(() => {
              const rev = parseFloat(calcMonthlyRev) || 0
              const cost = parseFloat(calcFixedCost) || 0
              const annualProj = rev * 12
              const tetoPct = Math.min(150, (annualProj / 81000) * 100)
              const proLabore = Math.max(0, (rev - cost - 86.05) * 0.8)
              const balance30d = Math.max(0, rev - cost - 86.05)

              return (
                <div className="grid grid-cols-3 gap-3 pt-1">
                  <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
                    <span className="text-[10px] uppercase font-semibold text-slate-400 block">
                      Comprometimento do Teto
                    </span>
                    <strong
                      className={`text-base font-mono font-bold mt-0.5 block ${
                        tetoPct > 100 ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {tetoPct.toFixed(1)}%
                    </strong>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
                    <span className="text-[10px] uppercase font-semibold text-slate-400 block">
                      Pró-Labore Líquido (80%)
                    </span>
                    <strong className="text-base font-mono font-bold text-blue-400 mt-0.5 block">
                      R$ {proLabore.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </strong>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
                    <span className="text-[10px] uppercase font-semibold text-slate-400 block">
                      Resultado Operacional 30d
                    </span>
                    <strong className="text-base font-mono font-bold text-white mt-0.5 block">
                      R$ {balance30d.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </strong>
                  </div>
                </div>
              )
            })()}
          </div>

          {/* 4 Technical Modules */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            {[
              { icon: TrendingUp, title: 'Tesouraria 30/60/90d', desc: 'Projeção de liquidez' },
              { icon: Calculator, title: 'Apuração IRPF', desc: 'Presunção 32%, 16% e 8%' },
              { icon: FileText, title: 'Dossiê Contábil', desc: 'Laudo PDF para bancos' },
              { icon: CheckCircle2, title: 'Conciliação OFX', desc: 'Importação bancária' },
            ].map((mod) => (
              <div
                key={mod.title}
                className="p-3 rounded-lg bg-slate-900/60 border border-slate-800/90"
              >
                <mod.icon className="w-4 h-4 text-blue-400 mb-1.5" />
                <h4 className="text-xs font-bold text-white">{mod.title}</h4>
                <p className="text-[11px] text-slate-400">{mod.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Footer info */}
        <div className="hidden lg:flex items-center justify-between text-xs text-slate-500 border-t border-slate-800 pt-5">
          <span>&copy; {new Date().getFullYear()} MEI Fácil ERP — Escrituração e Gestão Fiscal</span>
          <span className="flex items-center space-x-2">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Ambiente Criptografado • Conformidade LGPD</span>
          </span>
        </div>
      </div>

      {/* PAINEL DIREITO (AUTENTICAÇÃO CORPORATIVA) */}
      <div className="lg:w-5/12 flex items-center justify-center p-6 sm:p-12 relative bg-white dark:bg-slate-900">
        <div className="absolute top-6 right-6">
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
            title="Alternar Modo de Exibição"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-600" />
            )}
          </button>
        </div>

        <div className="w-full max-w-md space-y-6 my-auto">
          <div className="space-y-1.5 border-b border-slate-200 dark:border-slate-800 pb-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Portal do Contribuinte & Gestor
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {mode === 'login' ? 'Acesso ao Sistema Gerencial' : 'Credenciamento de CNPJ / MEI'}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 text-xs">
              {mode === 'login'
                ? 'Informe suas credenciais cadastradas para acessar o ambiente operacional.'
                : 'Preencha os dados cadastrais do titular ou pessoa jurídica.'}
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Razão Social ou Nome do Titular
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    {...register('name')}
                    type="text"
                    placeholder="Ex: R. S. Cerqueira Serviços"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
                {errors.name && (
                  <p className="text-rose-600 text-xs mt-1 font-medium">
                    {String(errors.name.message)}
                  </p>
                )}
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  E-mail Corporativo
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    {...register('email')}
                    type="email"
                    placeholder="contato@empresa.com.br"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
                {errors.email && (
                  <p className="text-rose-600 text-xs mt-1 font-medium">
                    {String(errors.email.message)}
                  </p>
                )}
              </div>
            )}

            {/* E-mail ou CPF / CNPJ */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                {mode === 'login' ? 'Identificação (E-mail, CNPJ ou CPF)' : 'CNPJ ou CPF do Titular'}
              </label>
              <div className="relative">
                {watchDocument?.includes('@') ? (
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                ) : documentType === 'cpf' ? (
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                ) : (
                  <Building className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                )}
                <input
                  {...register('cpfCnpj')}
                  type="text"
                  placeholder={
                    mode === 'login'
                      ? 'E-mail ou 00.000.000/0001-00'
                      : '00.000.000/0001-00'
                  }
                  value={watchDocument}
                  onChange={(e) => handleDocumentChange(e.target.value)}
                  className="w-full pl-10 pr-16 py-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  {watchDocument?.includes('@') ? 'E-MAIL' : documentType}
                </span>
              </div>
              {errors.cpfCnpj && (
                <p className="text-rose-600 text-xs mt-1 font-medium">
                  {String(errors.cpfCnpj.message)}
                </p>
              )}
            </div>

            {/* Senha */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Senha de Acesso
                </label>
                {mode === 'login' && (
                  <a
                    href="/forgot-password"
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Recuperar senha
                  </a>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-rose-600 text-xs mt-1 font-medium">
                  {String(errors.password.message)}
                </p>
              )}
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Confirmação de Senha
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    {...register('confirmPassword')}
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p className="text-rose-600 text-xs mt-1 font-medium">
                    {String(errors.confirmPassword.message)}
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-semibold text-sm transition-colors flex items-center justify-center space-x-2 disabled:opacity-50 mt-4"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Autenticando...</span>
                </>
              ) : (
                <span>
                  {mode === 'login' ? 'Acessar Ambiente Operacional' : 'Concluir Credenciamento'}
                </span>
              )}
            </button>
          </form>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isGoogleLoading}
              className="w-full py-2.5 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 font-medium text-xs transition-colors flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              {isGoogleLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              ) : (
                <>
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span>Autenticação Corporativa Google</span>
                </>
              )}
            </button>
          </div>

          <div className="text-center pt-4 border-t border-slate-200 dark:border-slate-800">
            {mode === 'login' ? (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Empresa ainda não credenciada?{' '}
                <a
                  href="/register"
                  className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Solicitar acesso ao sistema
                </a>
              </p>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Já possui credencial ativa?{' '}
                <a
                  href="/login"
                  className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Acessar portal
                </a>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
