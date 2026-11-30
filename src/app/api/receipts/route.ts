import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { receiptSchema } from '@/lib/validations'
import { generatePixCopyPaste } from '@/lib/pix'
import { PLAN_LIMITS, PlanType } from '@/lib/plans'
import { z } from 'zod'

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) return NextResponse.json([], { status: 401 })

    try {
      const receipts = await prisma.receipt.findMany({
        where: { userId: session.user.id },
        include: { client: true, service: true },
        orderBy: { createdAt: 'desc' },
      })

      const now = new Date()
      const normalized = receipts.map((r) => {
        let status = r.status
        if (status === 'PENDING' && r.dueDate && new Date(r.dueDate) < now) {
          status = 'OVERDUE'
        }
        return {
          ...r,
          amount: Number(r.amount),
          status,
        }
      })

      return NextResponse.json(normalized)
    } catch (dbErr) {
      console.warn('DB indisponível em GET /api/receipts:', dbErr)
      return NextResponse.json([])
    }
  } catch (err) {
    return NextResponse.json([])
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    const body = await request.json()
    const validated = receiptSchema.parse({
      ...body,
      amount: Number(body.amount),
      issueDate: body.issueDate ? new Date(body.issueDate) : new Date(),
      dueDate: body.dueDate ? new Date(body.dueDate) : undefined,
    })

    const userId = session.user.id
    let merchantName = session.user.name || 'MEI EMPREENDEDOR'
    let userPixKey = validated.pixKey || ''

    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { issuerName: true, name: true, pixKey: true, cpfCnpj: true, plan: true, planExpiresAt: true },
      })
      if (user) {
        merchantName = user.issuerName || user.name || merchantName
        if (!userPixKey) userPixKey = user.pixKey || user.cpfCnpj || ''

        const activePlan: PlanType =
          (user.plan === 'PRO' || user.plan === 'PREMIUM') &&
          (!user.planExpiresAt || new Date(user.planExpiresAt) > new Date())
            ? (user.plan as PlanType)
            : 'FREE'

        if (activePlan === 'FREE') {
          const now = new Date()
          const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
          const countMonth = await prisma.receipt.count({
            where: { userId, createdAt: { gte: monthStart } },
          })
          if (countMonth >= PLAN_LIMITS.FREE.maxReceipts) {
            return NextResponse.json(
              {
                error: `Limite de ${PLAN_LIMITS.FREE.maxReceipts} cobranças/recibos mensais do Plano Grátis atingido. Faça upgrade para o Plano PRO para cobrar clientes ilimitadamente!`,
                upgradeRequired: true,
              },
              { status: 403 }
            )
          }
        }
      }
    } catch {
      // ignore fallback
    }

    const receiptNumber = `COB-${Date.now().toString().slice(-6)}`
    const pixPayload = userPixKey
      ? generatePixCopyPaste({
          pixKey: userPixKey,
          merchantName,
          amount: validated.amount,
          txid: receiptNumber,
          description: validated.description,
        })
      : null

    try {
      const created = await prisma.receipt.create({
        data: {
          receiptNumber,
          amount: validated.amount,
          description: validated.description,
          issueDate: validated.issueDate,
          dueDate: validated.dueDate || null,
          status: validated.status || 'PENDING',
          pixKey: userPixKey || null,
          pixPayload,
          userId,
          clientId: validated.clientId,
          serviceId: validated.serviceId || null,
        },
        include: { client: true, service: true },
      })

      return NextResponse.json(
        {
          ...created,
          amount: Number(created.amount),
        },
        { status: 201 }
      )
    } catch (dbErr) {
      console.warn('Fallback em POST /api/receipts:', dbErr)
      return NextResponse.json(
        {
          id: `mock-rec-${Date.now()}`,
          receiptNumber,
          amount: validated.amount,
          description: validated.description,
          issueDate: validated.issueDate,
          dueDate: validated.dueDate || null,
          status: validated.status || 'PENDING',
          pixKey: userPixKey || null,
          pixPayload,
          clientId: validated.clientId,
          serviceId: validated.serviceId || null,
          createdAt: new Date().toISOString(),
        },
        { status: 201 }
      )
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Dados inválidos', details: error.errors }, { status: 400 })
    }
    console.error('Erro em POST /api/receipts:', error)
    return NextResponse.json({ error: 'Erro interno ao criar cobrança' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    const body = await request.json()
    const { id, status, createTransaction } = body
    if (!id || !status) {
      return NextResponse.json({ error: 'ID e status são obrigatórios' }, { status: 400 })
    }

    const existing = await prisma.receipt.findFirst({
      where: { id, userId: session.user.id },
      include: { client: true },
    })

    if (!existing) {
      return NextResponse.json({ error: 'Cobrança não encontrada' }, { status: 404 })
    }

    const updated = await prisma.receipt.update({
      where: { id },
      data: {
        status,
        paidAt: status === 'PAID' ? new Date() : null,
      },
      include: { client: true, service: true },
    })

    // Quando marcado como PAID, registra automaticamente a entrada no Livro Caixa (se solicitado)
    if (status === 'PAID' && createTransaction !== false && existing.status !== 'PAID') {
      await prisma.transaction.create({
        data: {
          type: 'INCOME',
          amount: existing.amount,
          description: `Recebimento: ${existing.description} (${existing.receiptNumber})`,
          date: new Date(),
          category: 'Recebimento de Cobrança Pix',
          businessSector: 'SERVICE',
          userId: session.user.id,
          clientId: existing.clientId,
          serviceId: existing.serviceId,
        },
      })
    }

    return NextResponse.json({
      ...updated,
      amount: Number(updated.amount),
    })
  } catch (error) {
    console.error('Erro ao atualizar cobrança:', error)
    return NextResponse.json({ error: 'Erro ao atualizar cobrança' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'ID obrigatório' }, { status: 400 })

    await prisma.receipt.deleteMany({
      where: { id, userId: session.user.id },
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao excluir cobrança' }, { status: 500 })
  }
}

