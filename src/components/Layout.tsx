'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession, signOut } from 'next-auth/react'
import { useTheme } from 'next-themes'
import MeiOnboarding from '@/components/MeiOnboarding'
import { formatCpfCnpj } from '@/lib/validations'
import {
  LayoutDashboard,
  Landmark,
  Receipt,
  Users,
  Briefcase,
  FileCheck2,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  Shield,
  Building2,
  HelpCircle,
  CreditCard,
  ChevronRight,
  Lock,
} from 'lucide-react'

interface LayoutProps {
  children: React.ReactNode
}

export default function Layout({ children }: LayoutProps) {
  const pathname = usePathname()
  const { data: session, update: updateSession } = useSession()
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const { theme, setTheme } = useTheme()
  const [showOnboarding, setShowOnboarding] = useState(false)

  useEffect(() => {
    const isDismissed =
      typeof window !== 'undefined' &&
      sessionStorage.getItem('mei_onboarding_dismissed') === 'true'
    if (session?.user && !(session.user as any).cpfCnpj && !isDismissed) {
      setShowOnboarding(true)
    } else if ((session?.user as any)?.cpfCnpj) {
      setShowOnboarding(false)
    }
  }, [session])

  const handleCompleteOnboarding = async () => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('mei_onboarding_dismissed', 'true')
    }
    setShowOnboarding(false)
    if (updateSession) {
      await updateSession()
    }
  }

  const isAdmin = Boolean(
    (session?.user as any)?.isAdmin ||
      (session?.user as any)?.cpfCnpj === '03207834566' ||
      session?.user?.email?.toLowerCase() === 'ramonssa100@gmail.com'
  )

  const userPlan = (session?.user as any)?.plan || 'FREE'
  const userDoc = (session?.user as any)?.cpfCnpj

  const navGroups = [
    ...(isAdmin
      ? [
          {
            group: 'ADMINISTRAÇÃO MASTER',
            items: [
              { name: 'Gestão de Assinaturas', href: '/admin', icon: Shield },
            ],
          },
        ]
      : []),
    {
      group: 'TESOURARIA & OPERAÇÃO',
      items: [
        { name: 'Visão Executiva', href: '/', icon: LayoutDashboard },
        { name: 'Contas a Receber & Pix', href: '/receipts', icon: FileCheck2 },
        { name: 'Livro Caixa & Conciliação', href: '/transactions', icon: Receipt },
      ],
    },
    {
      group: 'FISCAL & CONTÁBIL',
      items: [
        { name: 'Obrigações SIMEI & IRPF', href: '/fiscal', icon: Landmark },
        { name: 'Parâmetros & NFS-e', href: '/settings', icon: Building2 },
        { name: 'Legislação & Normas', href: '/help', icon: HelpCircle },
      ],
    },
    {
      group: 'CADASTROS & COMERCIAL',
      items: [
        { name: 'Cadastro de Tomadores', href: '/clients', icon: Users },
        { name: 'Catálogo de Serviços', href: '/services', icon: Briefcase },
        { name: 'Licenciamento & Plano', href: '/plans', icon: CreditCard },
      ],
    },
  ]

  const flatNavigation = navGroups.flatMap((g) => g.items)
  const currentNav = flatNavigation.find((i) => i.href === pathname)

  return (
    <div className="min-h-screen bg-[#f4f6f9] dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100 font-sans antialiased pb-20 lg:pb-0">
      {showOnboarding && <MeiOnboarding onComplete={handleCompleteOnboarding} />}

      {/* ENTERPRISE DARK SIDEBAR */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0f172a] text-slate-300 border-r border-slate-800 transform ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } transition-transform duration-200 ease-in-out lg:translate-x-0 flex flex-col justify-between`}
      >
        <div className="overflow-y-auto">
          {/* Corporate Brand Header */}
          <div className="flex items-center justify-between px-5 h-16 border-b border-slate-800/90 bg-[#0b1120]">
            <Link href="/" className="flex items-center space-x-3">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-black text-xs tracking-tighter shadow-xs">
                MF
              </div>
              <div>
                <div className="flex items-center space-x-1.5">
                  <span className="text-sm font-bold tracking-tight text-white">
                    MEI FÁCIL
                  </span>
                  <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-800 text-blue-400 border border-slate-700">
                    ERP
                  </span>
                </div>
                <span className="text-[10px] font-medium text-slate-400 block">
                  Gestão Contábil & Fiscal
                </span>
              </div>
            </Link>

            <button
              onClick={() => setIsSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Structured Corporate Navigation */}
          <nav className="px-3 py-4 space-y-5">
            {navGroups.map((section) => (
              <div key={section.group}>
                <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {section.group}
                </p>
                <ul className="space-y-0.5">
                  {section.items.map((item) => {
                    const Icon = item.icon
                    const isActive = pathname === item.href
                    return (
                      <li key={item.name}>
                        <Link
                          href={item.href}
                          onClick={() => setIsSidebarOpen(false)}
                          className={`flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                            isActive
                              ? 'bg-blue-600/15 text-blue-400 font-semibold border-l-2 border-blue-500'
                              : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                          }`}
                        >
                          <div className="flex items-center space-x-2.5">
                            <Icon
                              className={`w-4 h-4 ${
                                isActive ? 'text-blue-400' : 'text-slate-500'
                              }`}
                            />
                            <span>{item.name}</span>
                          </div>
                          {isActive && (
                            <ChevronRight className="w-3.5 h-3.5 text-blue-400" />
                          )}
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* Corporate License & Operator Footer */}
        <div className="p-3.5 border-t border-slate-800 bg-[#0b1120] space-y-3">
          <Link
            href="/plans"
            className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 flex items-center justify-between transition-colors"
          >
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                Licença Operacional
              </span>
              <span className="text-xs font-bold text-white">
                {userPlan === 'PREMIUM'
                  ? 'Corporate Premium'
                  : userPlan === 'PRO'
                  ? 'Profissional PRO'
                  : 'Básico (Avaliação)'}
              </span>
            </div>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase border ${
                userPlan === 'PRO' || userPlan === 'PREMIUM'
                  ? 'bg-emerald-950/80 text-emerald-400 border-emerald-800'
                  : 'bg-amber-950/80 text-amber-400 border-amber-800'
              }`}
            >
              {userPlan === 'PRO' || userPlan === 'PREMIUM' ? 'Ativa' : 'Upgrade'}
            </span>
          </Link>

          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-200 font-bold text-xs shrink-0">
                {session?.user?.name ? session.user.name[0].toUpperCase() : 'M'}
              </div>
              <div className="truncate">
                <p className="text-xs font-semibold text-slate-200 truncate">
                  {session?.user?.name || 'Operador MEI'}
                </p>
                <p className="text-[10px] text-slate-500 font-mono truncate">
                  {userDoc ? formatCpfCnpj(userDoc) : session?.user?.email}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-1">
              <button
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                title="Alternar Modo de Exibição"
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-md transition-colors"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>

              <button
                onClick={() => signOut()}
                title="Encerrar Sessão"
                className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-md transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* TOP ENTERPRISE HEADER BAR */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-40 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 h-14 flex items-center">
          <div className="w-full px-4 sm:px-6 lg:px-8 flex items-center justify-between">
            {/* Breadcrumb & Mobile Drawer Trigger */}
            <div className="flex items-center space-x-3">
              <button
                type="button"
                className="lg:hidden p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                onClick={() => setIsSidebarOpen(true)}
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="flex items-center space-x-2 text-xs">
                <span className="font-semibold text-slate-400 hidden sm:inline">
                  Sistema Contábil SIMEI
                </span>
                <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  {currentNav?.name || 'Painel Gerencial'}
                </span>
              </div>
            </div>

            {/* Right Status Indicators */}
            <div className="flex items-center space-x-4">
              <div className="hidden md:flex items-center space-x-2 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                <span>Enquadramento: LC 123/2006 (SIMEI)</span>
              </div>

              <div className="hidden sm:flex items-center space-x-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                <Lock className="w-3 h-3 text-slate-400" />
                <span>Limite Anual: R$ 81.000,00</span>
              </div>
            </div>
          </div>
        </header>

        {/* MAIN WORKSPACE CONTAINER */}
        <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">{children}</main>
      </div>

      {/* MOBILE DRAWER OVERLAY */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* MOBILE BOTTOM NAVIGATION */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-2 py-1.5">
        <div className="flex items-center justify-around">
          {flatNavigation.slice(0, 5).map((item) => {
            const Icon = item.icon
            const isActive = pathname === item.href
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex flex-col items-center justify-center px-2 py-1 rounded-md transition-colors ${
                  isActive
                    ? 'text-blue-600 dark:text-blue-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400 font-medium'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] mt-0.5 truncate max-w-[68px]">
                  {item.name.split(' ')[0]}
                </span>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
