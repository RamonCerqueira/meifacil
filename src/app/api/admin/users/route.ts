import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { PLAN_PRICES } from '@/lib/plans'
import bcrypt from 'bcryptjs'

async function verifyAdminAccess() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return { allowed: false, userId: null }

  if ((session.user as any).isAdmin) {
    return { allowed: true, userId: session.user.id }
  }

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { cpfCnpj: true, email: true, role: true },
    })
    const adminEmail = (process.env.ADMIN_EMAIL || 'ramonssa100@gmail.com').toLowerCase()
    const isOwner =
      dbUser?.cpfCnpj === '03207834566' ||
      dbUser?.email?.toLowerCase() === 'ramonssa100@gmail.com' ||
      (adminEmail && dbUser?.email?.toLowerCase() === adminEmail) ||
      (dbUser as any)?.role === 'ADMIN'

    return { allowed: Boolean(isOwner), userId: session.user.id }
  } catch {
    return { allowed: false, userId: session.user.id }
  }
}

export async function GET(request: NextRequest) {
  try {
    const auth = await verifyAdminAccess()
    if (!auth.allowed) {
      return NextResponse.json(
        { error: 'Acesso restrito ao Administrador Master.' },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const query = (searchParams.get('q') || '').trim().toLowerCase()
    const planFilter = searchParams.get('plan') || 'ALL'
    const statusFilter = searchParams.get('status') || 'ALL'

    const [users, recentPayments] = await Promise.all([
      prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          email: true,
          cpfCnpj: true,
          issuerName: true,
          whatsappPhone: true,
          plan: true,
          planExpiresAt: true,
          role: true,
          isBlocked: true,
          acquisitionChannel: true,
          createdAt: true,
          _count: {
            select: {
              transactions: true,
              receipts: true,
              clients: true,
            },
          },
        },
      }),
      prisma.subscriptionPayment.findMany({
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: {
          user: {
            select: { name: true, email: true, cpfCnpj: true },
          },
        },
      }),
    ])

    const now = new Date()

    let totalUsers = users.length
    let activeProCount = 0
    let activePremiumCount = 0
    let expiredCount = 0
    let blockedCount = 0
    let freeCount = 0

    const enrichedUsers = users.map((u) => {
      const isExpired =
        (u.plan === 'PRO' || u.plan === 'PREMIUM') &&
        u.planExpiresAt &&
        new Date(u.planExpiresAt) < now

      const effectivePlan = isExpired ? 'EXPIRED' : u.plan

      if (u.isBlocked) blockedCount++
      if (isExpired) {
        expiredCount++
      } else if (u.plan === 'PRO') {
        activeProCount++
      } else if (u.plan === 'PREMIUM') {
        activePremiumCount++
      } else {
        freeCount++
      }

      const daysRemaining = u.planExpiresAt
        ? Math.ceil((new Date(u.planExpiresAt).getTime() - now.getTime()) / 86_400_000)
        : null

      return {
        ...u,
        effectivePlan,
        daysRemaining,
      }
    })

    const filteredUsers = enrichedUsers.filter((u) => {
      if (planFilter !== 'ALL' && u.plan !== planFilter) return false
      if (statusFilter === 'BLOCKED' && !u.isBlocked) return false
      if (statusFilter === 'EXPIRED' && u.effectivePlan !== 'EXPIRED') return false
      if (
        statusFilter === 'ACTIVE_PAID' &&
        u.effectivePlan !== 'PRO' &&
        u.effectivePlan !== 'PREMIUM'
      )
        return false

      if (!query) return true
      const cleanQ = query.replace(/\D/g, '')
      return (
        (u.name || '').toLowerCase().includes(query) ||
        (u.issuerName || '').toLowerCase().includes(query) ||
        (u.email || '').toLowerCase().includes(query) ||
        (u.whatsappPhone || '').toLowerCase().includes(query) ||
        (cleanQ.length > 0 && (u.cpfCnpj || '').includes(cleanQ))
      )
    })

    const totalRevenueApproved = recentPayments
      .filter((p) => p.status === 'approved')
      .reduce((acc, p) => acc + Number(p.amount), 0)

    const estimatedMrr =
      activeProCount * PLAN_PRICES.PRO + activePremiumCount * PLAN_PRICES.PREMIUM

    return NextResponse.json({
      stats: {
        totalUsers,
        activeProCount,
        activePremiumCount,
        totalPaidActive: activeProCount + activePremiumCount,
        freeCount,
        expiredCount,
        blockedCount,
        estimatedMrr: Number(estimatedMrr.toFixed(2)),
        estimatedArr: Number((estimatedMrr * 12).toFixed(2)),
        totalRevenueApproved: Number(totalRevenueApproved.toFixed(2)),
      },
      users: filteredUsers,
      recentPayments: recentPayments.map((p) => ({
        ...p,
        amount: Number(p.amount),
      })),
    })
  } catch (error) {
    console.error('Erro em GET /api/admin/users:', error)
    return NextResponse.json(
      { error: 'Erro interno ao carregar painel administrativo.' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await verifyAdminAccess()
    if (!auth.allowed) {
      return NextResponse.json(
        { error: 'Acesso restrito ao Administrador Master.' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const {
      targetUserId,
      action,
      plan,
      durationDays,
      amountPaid,
      newPassword,
      role,
    } = body

    if (!targetUserId || !action) {
      return NextResponse.json(
        { error: 'targetUserId e action são obrigatórios.' },
        { status: 400 }
      )
    }

    // 1. Ativar / Renovar Assinatura (Pix Caixa Econômica ou Manual)
    if (action === 'ACTIVATE_PLAN') {
      const targetPlan = plan === 'PREMIUM' ? 'PREMIUM' : 'PRO'
      const days = Number(durationDays) || 30
      const expiresAt = new Date()
      expiresAt.setDate(expiresAt.getDate() + days)

      const defaultAmt =
        targetPlan === 'PREMIUM'
          ? days >= 300
            ? PLAN_PRICES.PREMIUM_ANNUAL
            : PLAN_PRICES.PREMIUM
          : days >= 300
          ? PLAN_PRICES.PRO_ANNUAL
          : PLAN_PRICES.PRO

      const paidValue = amountPaid !== undefined ? Number(amountPaid) : defaultAmt

      await prisma.$transaction([
        prisma.user.update({
          where: { id: targetUserId },
          data: {
            plan: targetPlan as any,
            planExpiresAt: expiresAt,
            isBlocked: false,
          },
        }),
        prisma.subscriptionPayment.create({
          data: {
            userId: targetUserId,
            mpPaymentId: `PIX-CAIXA-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            amount: paidValue,
            status: 'approved',
            paymentMethod: `Pix Direto Caixa (${days}d ${targetPlan})`,
            paidAt: new Date(),
          },
        }),
      ])

      return NextResponse.json({
        success: true,
        message: `Plano ${targetPlan} ativado por ${days} dias com sucesso!`,
      })
    }

    // 2. Desativar Assinatura (Voltar para FREE)
    if (action === 'DEACTIVATE_PLAN') {
      await prisma.user.update({
        where: { id: targetUserId },
        data: {
          plan: 'FREE',
          planExpiresAt: null,
        },
      })

      return NextResponse.json({
        success: true,
        message: 'Assinatura desativada. Usuário retornou para o plano Grátis.',
      })
    }

    // 3. Bloquear / Desbloquear Conta
    if (action === 'TOGGLE_BLOCK') {
      const existing = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: { isBlocked: true, cpfCnpj: true },
      })

      if (existing?.cpfCnpj === '03207834566') {
        return NextResponse.json(
          { error: 'Não é possível bloquear a conta Master do proprietário.' },
          { status: 400 }
        )
      }

      const nextBlocked = !existing?.isBlocked
      await prisma.user.update({
        where: { id: targetUserId },
        data: { isBlocked: nextBlocked },
      })

      return NextResponse.json({
        success: true,
        isBlocked: nextBlocked,
        message: nextBlocked
          ? 'Conta bloqueada com sucesso. O usuário não poderá fazer login.'
          : 'Conta desbloqueada com sucesso!',
      })
    }

    // 4. Redefinir Senha Manualmente pelo Admin (Suporte via WhatsApp)
    if (action === 'RESET_PASSWORD') {
      if (!newPassword || String(newPassword).length < 6) {
        return NextResponse.json(
          { error: 'A nova senha deve ter pelo menos 6 caracteres.' },
          { status: 400 }
        )
      }
      const hashedPassword = await bcrypt.hash(String(newPassword), 12)
      await prisma.user.update({
        where: { id: targetUserId },
        data: { password: hashedPassword },
      })

      return NextResponse.json({
        success: true,
        message: 'Senha do usuário redefinida pelo Administrador!',
      })
    }

    // 5. Promover / Remover permissão de Admin
    if (action === 'SET_ROLE') {
      await prisma.user.update({
        where: { id: targetUserId },
        data: { role: role === 'ADMIN' ? 'ADMIN' : 'USER' },
      })
      return NextResponse.json({
        success: true,
        message: `Permissão alterada para ${role}.`,
      })
    }

    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
  } catch (error) {
    console.error('Erro em PATCH /api/admin/users:', error)
    return NextResponse.json(
      { error: 'Erro interno ao executar ação administrativa.' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await verifyAdminAccess()
    if (!auth.allowed) {
      return NextResponse.json(
        { error: 'Acesso restrito ao Administrador Master.' },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const targetUserId = searchParams.get('id')
    if (!targetUserId) {
      return NextResponse.json({ error: 'ID do usuário obrigatório.' }, { status: 400 })
    }

    const existing = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { cpfCnpj: true },
    })

    if (existing?.cpfCnpj === '03207834566') {
      return NextResponse.json(
        { error: 'Não é possível excluir a conta Master do proprietário.' },
        { status: 400 }
      )
    }

    await prisma.user.delete({
      where: { id: targetUserId },
    })

    return NextResponse.json({
      success: true,
      message: 'Usuário e todos os seus dados foram excluídos permanentemente.',
    })
  } catch (error) {
    console.error('Erro em DELETE /api/admin/users:', error)
    return NextResponse.json(
      { error: 'Erro ao excluir usuário.' },
      { status: 500 }
    )
  }
}
