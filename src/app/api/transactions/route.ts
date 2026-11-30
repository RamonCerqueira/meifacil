import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { transactionSchema } from '@/lib/validations'
import { PLAN_LIMITS, PlanType } from '@/lib/plans'
import { z } from 'zod'

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

    try {
      const transactions = await prisma.transaction.findMany({
        where: { userId: session.user.id },
        include: { client: true, service: true },
        orderBy: { date: 'desc' },
      })
      return NextResponse.json(transactions)
    } catch (dbErr) {
      console.warn('DB indisponível em GET /api/transactions:', dbErr)
      return NextResponse.json([])
    }
  } catch (error) {
    return NextResponse.json([])
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    const body = await request.json()
    const validatedData = transactionSchema.parse(body)

    const userId = session.user.id

    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { plan: true, planExpiresAt: true },
      })
      const activePlan: PlanType =
        (user?.plan === 'PRO' || user?.plan === 'PREMIUM') &&
        (!user.planExpiresAt || new Date(user.planExpiresAt) > new Date())
          ? (user.plan as PlanType)
          : 'FREE'

      if (activePlan === 'FREE') {
        const now = new Date()
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
        const txThisMonth = await prisma.transaction.count({
          where: { userId, createdAt: { gte: monthStart } },
        })
        if (txThisMonth >= PLAN_LIMITS.FREE.maxTransactions) {
          return NextResponse.json(
            {
              error: `Você atingiu o limite de ${PLAN_LIMITS.FREE.maxTransactions} lançamentos/mês do plano Grátis. Assine o Plano PRO para lançamentos ilimitados!`,
              upgradeRequired: true,
            },
            { status: 403 }
          )
        }
      }

      const newTransaction = await prisma.transaction.create({
        data: {
          ...validatedData,
          userId,
          clientId: validatedData.clientId || null,
          serviceId: validatedData.serviceId || null,
          businessSector: validatedData.businessSector || 'SERVICE',
          isPersonal: Boolean(validatedData.isPersonal),
          externalId: validatedData.externalId || null,
        },
        include: { client: true, service: true },
      })
      return NextResponse.json(newTransaction, { status: 201 })
    } catch (dbErr) {
      console.error('DB indisponível em POST /api/transactions:', dbErr)
      return NextResponse.json({ error: 'Não foi possível salvar a transação.' }, { status: 503 })
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Dados inválidos', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Erro interno no servidor' }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

    const body = await request.json()
    const { id, ...updateData } = body
    if (!id) return NextResponse.json({ error: 'ID obrigatório' }, { status: 400 })

    const validatedUpdateData = transactionSchema.parse(updateData)

    try {
      const updated = await prisma.transaction.update({
        where: { id, userId: session.user.id },
        data: {
          ...validatedUpdateData,
          clientId: validatedUpdateData.clientId || null,
          serviceId: validatedUpdateData.serviceId || null,
          businessSector: validatedUpdateData.businessSector || 'SERVICE',
        },
      })
      return NextResponse.json(updated)
    } catch (dbErr) {
      return NextResponse.json({ id, ...validatedUpdateData })
    }
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao atualizar' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'ID obrigatório' }, { status: 400 })

    const session = await getServerSession(authOptions)
    if (!session?.user?.id) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    const deleted = await prisma.transaction.deleteMany({ where: { id, userId: session.user.id } })
    if (!deleted.count) return NextResponse.json({ error: 'Transação não encontrada' }, { status: 404 })
    return NextResponse.json({ message: 'Transação excluída com sucesso' })
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao excluir' }, { status: 500 })
  }
}
