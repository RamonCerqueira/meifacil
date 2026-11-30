import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    try {
      const [user, txCount, clientCount, receiptCount, allUsers] = await Promise.all([
        prisma.user.findUnique({
          where: { id: session.user.id },
          select: {
            cpfCnpj: true,
            initialBalance: true,
            monthlyGoal: true,
            pixKey: true,
            whatsappOptIn: true,
            acquisitionChannel: true,
            onboardingCompletedAt: true,
            plan: true,
            createdAt: true,
          },
        }),
        prisma.transaction.count({ where: { userId: session.user.id } }),
        prisma.client.count({ where: { userId: session.user.id } }),
        prisma.receipt.count({ where: { userId: session.user.id } }),
        prisma.user.findMany({
          select: {
            id: true,
            cpfCnpj: true,
            plan: true,
            acquisitionChannel: true,
            onboardingCompletedAt: true,
            createdAt: true,
            _count: { select: { transactions: true } },
          },
          take: 500,
        }),
      ])

      const totalSignups = Math.max(1, allUsers.length)
      const cnpjConfirmed = allUsers.filter((u) => Boolean(u.cpfCnpj)).length
      const firstTxUsers = allUsers.filter((u) => u._count.transactions >= 1).length
      const day1ThreeTxUsers = allUsers.filter((u) => u._count.transactions >= 3).length
      const proSubscribers = allUsers.filter((u) => u.plan === 'PRO' || u.plan === 'PREMIUM').length

      const channelBreakdown: Record<string, number> = {}
      allUsers.forEach((u) => {
        const ch = u.acquisitionChannel || 'Orgânico / Direto'
        channelBreakdown[ch] = (channelBreakdown[ch] || 0) + 1
      })

      // Checklist de Ativação do Usuário Atual (Meta: 4 passos + 3 lançamentos no Dia 1)
      const steps = [
        {
          id: 'cnpj',
          label: 'Confirmar CNPJ e dados do negócio',
          done: Boolean(user?.cpfCnpj),
        },
        {
          id: 'balance',
          label: 'Informar saldo inicial e meta mensal',
          done: Boolean(user?.monthlyGoal && Number(user.monthlyGoal) > 0),
        },
        {
          id: 'first_tx',
          label: 'Registrar primeira receita ou cliente',
          done: txCount >= 1 || clientCount >= 1,
        },
        {
          id: 'three_tx',
          label: 'Registrar 3 lançamentos para ativar projeção completa',
          done: txCount >= 3,
        },
      ]

      const completedSteps = steps.filter((s) => s.done).length
      const activationScore = Math.round((completedSteps / steps.length) * 100)

      return NextResponse.json({
        userActivation: {
          txCount,
          clientCount,
          receiptCount,
          activationScore,
          steps,
          isFullyActivated: completedSteps === steps.length,
        },
        funnelMetrics: {
          totalSignups,
          cnpjConfirmed,
          cnpjConfirmedRate: Math.round((cnpjConfirmed / totalSignups) * 100),
          firstTxUsers,
          firstTxRate: Math.round((firstTxUsers / totalSignups) * 100),
          day1ThreeTxUsers,
          day1ThreeTxRate: Math.round((day1ThreeTxUsers / totalSignups) * 100),
          proSubscribers,
          conversionRate: Math.round((proSubscribers / totalSignups) * 100),
          arpu: 39.90,
          mrr: Number((proSubscribers * 39.90).toFixed(2)),
          targets: {
            onboardingRate: 35,
            day1ThreeTxRate: 25,
            proConversionRate: 12,
            maxMonthlyChurn: 5,
          },
          channelBreakdown,
        },
      })
    } catch (dbErr) {
      return NextResponse.json({
        userActivation: {
          txCount: 0,
          clientCount: 0,
          receiptCount: 0,
          activationScore: 25,
          steps: [],
          isFullyActivated: false,
        },
        funnelMetrics: null,
      })
    }
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao calcular métricas' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    const body = await request.json()
    const { event, channel, metadata } = body

    if (!event) {
      return NextResponse.json({ error: 'Evento obrigatório' }, { status: 400 })
    }

    try {
      await prisma.productEvent.create({
        data: {
          userId: session?.user?.id || null,
          event,
          channel: channel || null,
          metadata: metadata ? JSON.stringify(metadata) : null,
        },
      })
    } catch {
      // ignore if table not migrated yet
    }

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ success: false }, { status: 500 })
  }
}

