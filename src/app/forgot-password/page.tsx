'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { formatCpfCnpj } from '@/lib/validations'
import {
  ShieldCheck,
  Mail,
  KeyRound,
  ArrowLeft,
  ArrowRight,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'

export default function ForgotPasswordPage() {
  const router = useRouter()
  const [identifier, setIdentifier] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sentInfo, setSentInfo] = useState<{
    email?: string
    maskedEmail?: string
    message: string
    devToken?: string
  } | null>(null)

  const handleIdentifierChange = (val: string) => {
    setError('')
    // Se tiver apenas números e pontos/traços (sem @ ou letras), formata CPF/CNPJ
    if (/^[\d.\-/]+$/.test(val)) {
      setIdentifier(formatCpfCnpj(val))
    } else {
      setIdentifier(val)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!identifier.trim()) {
      setError('Informe seu e-mail ou CPF/CNPJ cadastrado.')
      return
    }

    try {
      setLoading(true)
      setError('')
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim() }),
      })

      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Não foi possível enviar o código.')
        return
      }

      setSentInfo({
        email: data.email || identifier.trim(),
        maskedEmail: data.maskedEmail,
        message: data.message,
        devToken: data.devToken,
      })
    } catch {
      setError('Erro de conexão ao solicitar código.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 font-sans">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-8 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Link
            href="/login"
            className="inline-flex items-center space-x-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar ao Login</span>
          </Link>

          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <span className="text-sm font-black text-slate-900 dark:text-white">MEI Fácil</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 text-[11px] font-black uppercase tracking-wider">
            <KeyRound className="w-3.5 h-3.5" />
            <span>Recuperação via Resend</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white">
            Esqueceu sua senha?
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            Informe seu <strong>E-mail</strong> ou <strong>CPF/CNPJ</strong>. Enviaremos um código de 6 dígitos para o seu e-mail cadastrado.
          </p>
        </div>

        {!sentInfo ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                E-mail ou CPF / CNPJ *
              </label>
              <div className="relative">
                <Mail className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => handleIdentifierChange(e.target.value)}
                  placeholder="seu@email.com ou 00.000.000/0001-00"
                  required
                  className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-sm shadow-lg shadow-indigo-500/25 flex items-center justify-center space-x-2 disabled:opacity-60 transition-all"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Enviando código por e-mail...</span>
                </>
              ) : (
                <>
                  <span>Receber Token por E-mail</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        ) : (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 space-y-2">
              <div className="flex items-center space-x-2 font-black text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Código enviado com sucesso!</span>
              </div>
              <p className="text-xs leading-relaxed">{sentInfo.message}</p>
              {sentInfo.devToken && (
                <div className="p-2.5 rounded-xl bg-amber-100/80 dark:bg-amber-950 text-amber-900 dark:text-amber-200 text-xs font-mono">
                  <strong>Modo Dev (sem RESEND_API_KEY):</strong> Token gerado:{" "}
                  <span className="font-black text-sm tracking-widest">{sentInfo.devToken}</span>
                </div>
              )}
            </div>

            <button
              onClick={() =>
                router.push(
                  `/reset-password?email=${encodeURIComponent(sentInfo.email || '')}${
                    sentInfo.devToken ? `&token=${encodeURIComponent(sentInfo.devToken)}` : ''
                  }`
                )
              }
              className="w-full py-3.5 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm shadow-lg shadow-indigo-500/20 flex items-center justify-center space-x-2 transition-all"
            >
              <span>Digitar Token de 6 Dígitos e Nova Senha</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => setSentInfo(null)}
              className="w-full text-center text-xs font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            >
              Não recebeu? Tentar novamente
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
