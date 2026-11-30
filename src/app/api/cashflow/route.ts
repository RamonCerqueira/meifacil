import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { getOfficialDasAmount, calculateTetoStatus } from '@/lib/fiscal'

const daysFromNow = (date: Date) => Math.ceil((date.getTime() - Date.now()) / 86_400_000)

export async function GET(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const days = Math.min(Math.max(Number(new URL(request.url).searchParams.get('days') || 30), 7), 90)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const until = new Date(today)
  until.setDate(until.getDate() + days)

  const currentYear = today.getFullYear()
  const currentMonth = today.getMonth() // 0-indexed

  try {
    const [user, allYearTransactions, futureTransactions, pendingReceipts, currentYearDas] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.user.id },
        select: {
          initialBalance: true,
          monthlyGoal: true,
          defaultSector: true,
          openingDate: true,
          pixKey: true,
          whatsappPhone: true,
          whatsappOptIn: true,
        },
      }),
      prisma.transaction.findMany({
        where: {
          userId: session.user.id,
          date: {
            gte: new Date(currentYear, 0, 1),
            lte: today,
          },
        },
      }),
      prisma.transaction.findMany({
        where: {
          userId: session.user.id,
          date: { gt: today, lte: until },
        },
        orderBy: { date: 'asc' },
      }),
      prisma.receipt.findMany({
        where: {
          userId: session.user.id,
          status: { in: ['PENDING', 'OVERDUE'] },
        },
        include: { client: true },
        orderBy: { dueDate: 'asc' },
      }),
      prisma.dasPayment.findMany({
        where: { userId: session.user.id, year: currentYear },
      }),
    ])

    const initialBalance = user?.initialBalance ? Number(user.initialBalance) : 0
    const monthlyGoal = user?.monthlyGoal ? Number(user.monthlyGoal) : 6750
    const sector = user?.defaultSector || 'SERVICE'

    // 1. Saldo acumulado realizado até hoje e Separação PF x PJ
    let realizedIncomeYear = 0
    let realizedBusinessExpensesYear = 0
    let realizedPersonalExpensesYear = 0

    let monthIncomePJ = 0
    let monthExpensePJ = 0
    let monthPersonalPF = 0

    allYearTransactions.forEach((tx) => {
      const amt = Number(tx.amount)
      const txDate = new Date(tx.date)
      const isCurrentMonth = txDate.getMonth() === currentMonth && txDate.getFullYear() === currentYear

      if (tx.type === 'INCOME') {
        realizedIncomeYear += amt
        if (isCurrentMonth) monthIncomePJ += amt
      } else {
        if (tx.isPersonal) {
          realizedPersonalExpensesYear += amt
          if (isCurrentMonth) monthPersonalPF += amt
        } else {
          realizedBusinessExpensesYear += amt
          if (isCurrentMonth) monthExpensePJ += amt
        }
      }
    })

    const currentBalance =
      initialBalance + realizedIncomeYear - realizedBusinessExpensesYear - realizedPersonalExpensesYear

    // 2. Pró-labore sugerido (Lucro líquido operacional do mês - Reserva de segurança de 20% para caixa PJ)
    const netBusinessMonth = Math.max(0, monthIncomePJ - monthExpensePJ)
    const suggestedProLabore = Math.max(0, netBusinessMonth * 0.8)
    const personalMixRatio =
      monthExpensePJ + monthPersonalPF > 0
        ? (monthPersonalPF / (monthExpensePJ + monthPersonalPF)) * 100
        : 0

    // 3. Contas a receber (Quem me deve) dentro da janela e atrasados
    let overdueReceivablesTotal = 0
    let upcomingReceivablesTotal = 0

    const receivablesEntries = pendingReceipts.map((r) => {
      const amt = Number(r.amount)
      const due = r.dueDate ? new Date(r.dueDate) : today
      const dUntil = daysFromNow(due)
      const isOverdue = dUntil < 0 || r.status === 'OVERDUE'
      if (isOverdue) {
        overdueReceivablesTotal += amt
      } else if (due <= until) {
        upcomingReceivablesTotal += amt
      }
      return {
        id: r.id,
        receiptNumber: r.receiptNumber,
        clientName: r.client?.name || 'Cliente',
        clientPhone: r.client?.phone || '',
        description: r.description,
        amount: amt,
        dueDate: due.toISOString(),
        daysUntil: dUntil,
        isOverdue,
        pixPayload: r.pixPayload,
      }
    })

    // 4. Lançamentos futuros agendados
    const futureEntries = futureTransactions.map((t) => ({
      id: t.id,
      type: t.type,
      amount: Number(t.amount),
      description: t.description,
      date: t.date,
      daysUntil: daysFromNow(new Date(t.date)),
    }))

    const scheduledIncome = futureEntries
      .filter((e) => e.type === 'INCOME')
      .reduce((acc, e) => acc + e.amount, 0)

    const scheduledExpenses = futureEntries
      .filter((e) => e.type === 'EXPENSE')
      .reduce((acc, e) => acc + e.amount, 0)

    // 5. Obrigações DAS nos próximos 30/60/90 dias
    let dasAmount = 86.05
    try {
      dasAmount = getOfficialDasAmount(sector, currentYear)
    } catch {
      dasAmount = 86.05
    }

    const monthsCount = Math.ceil(days / 30)
    const currentMonthDasPaid = currentYearDas.some(
      (d) => d.month === currentMonth + 1 && d.status === 'PAID'
    )
    const pendingDasCycles = currentMonthDasPaid ? Math.max(0, monthsCount - 1) : monthsCount
    const upcomingDasTotal = pendingDasCycles * dasAmount

    // Próximo vencimento dia 20
    const nextDasDate = new Date(currentYear, today.getDate() > 20 ? currentMonth + 1 : currentMonth, 20)
    const daysUntilDas = Math.max(0, daysFromNow(nextDasDate))

    // 6. Quanto posso gastar hoje? (Safe-to-Spend)
    // Fórmula: Saldo em Caixa Atual - Reserva Obrigatória do DAS do mês - Despesas Agendadas nos próximos 15 dias - 15% Reserva de Giro
    const nearTermExpenses = futureEntries
      .filter((e) => e.type === 'EXPENSE' && e.daysUntil <= 15)
      .reduce((acc, e) => acc + e.amount, 0)

    const dasReserve = currentMonthDasPaid ? 0 : dasAmount
    const safetyBuffer = Math.max(0, currentBalance * 0.15)
    const safeToSpendToday = Math.max(0, currentBalance - dasReserve - nearTermExpenses - safetyBuffer)

    // 7. Projeções para 30, 60 e 90 dias
    const projectedIncome = scheduledIncome + upcomingReceivablesTotal + overdueReceivablesTotal
    const projectedExpenses = scheduledExpenses + upcomingDasTotal
    const projectedBalance = currentBalance + projectedIncome - projectedExpenses

    // Saldo projetado especificamente para o dia 20 (vencimento do DAS)
    const receivablesBefore20 = receivablesEntries
      .filter((r) => !r.isOverdue && r.daysUntil <= daysUntilDas)
      .reduce((acc, r) => acc + r.amount, 0)
    const expensesBefore20 = futureEntries
      .filter((e) => e.type === 'EXPENSE' && e.daysUntil <= daysUntilDas)
      .reduce((acc, e) => acc + e.amount, 0)
    const projectedBalanceDay20 = currentBalance + receivablesBefore20 - expensesBefore20 - dasReserve

    // 8. Alertas Acionáveis Inteligentes
    const tetoStatus = calculateTetoStatus(realizedIncomeYear, user?.openingDate, currentYear)
    const actionableAlerts: Array<{
      id: string
      severity: 'CRITICAL' | 'WARNING' | 'INFO'
      title: string
      description: string
      actionLabel: string
      actionHref: string
    }> = []

    if (projectedBalanceDay20 < 0) {
      actionableAlerts.push({
        id: 'das-cash-risk',
        severity: 'CRITICAL',
        title: `Risco de caixa para o DAS do dia 20 (faltam R$ ${Math.abs(projectedBalanceDay20).toFixed(2)})`,
        description: `Seu saldo projetado para o dia 20 está negativo. Cobre clientes pendentes ou evite gastos hoje para garantir o pagamento da guia DAS.`,
        actionLabel: 'Cobrar Clientes Agora',
        actionHref: '/receipts',
      })
    }

    const overdueClientsCount = receivablesEntries.filter((r) => r.isOverdue).length
    if (overdueClientsCount > 0) {
      actionableAlerts.push({
        id: 'overdue-clients',
        severity: 'WARNING',
        title: `${overdueClientsCount} cobrança(s) em atraso somando R$ ${overdueReceivablesTotal.toFixed(2)}`,
        description: `Envie um lembrete automático via WhatsApp com Pix Copia e Cola para receber mais rápido.`,
        actionLabel: 'Abrir Painel Quem Me Deve',
        actionHref: '/receipts',
      })
    }

    if (tetoStatus.remainingAmount <= 15000) {
      actionableAlerts.push({
        id: 'teto-proximity',
        severity: tetoStatus.usedPercentage >= 90 ? 'CRITICAL' : 'WARNING',
        title: `Faltam R$ ${tetoStatus.remainingAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} para o teto anual do MEI`,
        description: `Você já utilizou ${tetoStatus.usedPercentage.toFixed(1)}% do limite anual. Simule o desenquadramento preventivo para não pagar multa retroativa.`,
        actionLabel: 'Simular Crescimento MEI',
        actionHref: '/fiscal',
      })
    }

    if (personalMixRatio > 30) {
      actionableAlerts.push({
        id: 'pf-pj-mix',
        severity: 'INFO',
        title: `Atenção: ${personalMixRatio.toFixed(0)}% das saídas deste mês são gastos pessoais (PF)`,
        description: `Separar o dinheiro pessoal do caixa da empresa evita confusão patrimonial. Seu pró-labore seguro sugerido este mês é R$ ${suggestedProLabore.toFixed(2)}.`,
        actionLabel: 'Revisar Livro Caixa',
        actionHref: '/transactions',
      })
    }

    return NextResponse.json({
      days,
      periodEnd: until,
      currentBalance,
      initialBalance,
      monthlyGoal,
      monthIncomePJ,
      monthExpensePJ,
      monthPersonalPF,
      suggestedProLabore,
      personalMixRatio,
      safeToSpendToday,
      dasReserve,
      daysUntilDas,
      projectedBalanceDay20,
      projectedIncome,
      projectedExpenses,
      projectedNet: projectedIncome - projectedExpenses,
      projectedBalance,
      overdueReceivablesTotal,
      upcomingReceivablesTotal,
      overdueClientsCount,
      receivables: receivablesEntries,
      entries: futureEntries,
      actionableAlerts,
      weeklyDigest: {
        receivedMonth: monthIncomePJ,
        toCollectTotal: overdueReceivablesTotal + upcomingReceivablesTotal,
        toCollectClientsCount: receivablesEntries.length,
        projectedDay20: projectedBalanceDay20,
        tetoUsedPercentage: tetoStatus.usedPercentage,
        daysUntilDas,
      },
    })
  } catch (error) {
    console.error('Erro em GET /api/cashflow:', error)
    return NextResponse.json({
      days,
      periodEnd: until,
      currentBalance: 0,
      initialBalance: 0,
      monthlyGoal: 6750,
      monthIncomePJ: 0,
      monthExpensePJ: 0,
      monthPersonalPF: 0,
      suggestedProLabore: 0,
      personalMixRatio: 0,
      safeToSpendToday: 0,
      dasReserve: 86.05,
      daysUntilDas: 10,
      projectedBalanceDay20: 0,
      projectedIncome: 0,
      projectedExpenses: 0,
      projectedNet: 0,
      projectedBalance: 0,
      overdueReceivablesTotal: 0,
      upcomingReceivablesTotal: 0,
      overdueClientsCount: 0,
      receivables: [],
      entries: [],
      actionableAlerts: [],
    })
  }
}
