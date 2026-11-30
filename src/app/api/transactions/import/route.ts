import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { parseOFXContent, parseCSVBankContent, ParsedBankEntry } from '@/lib/ofx'

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    const body = await request.json()
    const { action, content, format, entries } = body

    let defaultSector: 'SERVICE' | 'COMMERCE' | 'INDUSTRY' | 'TRANSPORT' = 'SERVICE'
    try {
      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { defaultSector: true, plan: true, planExpiresAt: true },
      })
      if (user?.defaultSector) defaultSector = user.defaultSector as any

      const isPaidActive =
        (user?.plan === 'PRO' || user?.plan === 'PREMIUM') &&
        (!user.planExpiresAt || new Date(user.planExpiresAt) > new Date())

      if (action === 'import' && !isPaidActive) {
        return NextResponse.json(
          {
            error:
              'A importação automática de extrato OFX/CSV é exclusiva para assinantes PRO e PREMIUM. Assine agora para economizar horas de digitação!',
            upgradeRequired: true,
          },
          { status: 403 }
        )
      }
    } catch {
      // ignore
    }

    // Modo 1: Preview/Parse do arquivo OFX ou CSV antes de confirmar
    if (action === 'parse') {
      if (!content || typeof content !== 'string') {
        return NextResponse.json({ error: 'Conteúdo do arquivo vazio' }, { status: 400 })
      }
      const isOfx =
        format === 'OFX' ||
        content.toUpperCase().includes('<OFX>') ||
        content.toUpperCase().includes('<STMTTRN>')

      const parsed = isOfx
        ? parseOFXContent(content, defaultSector)
        : parseCSVBankContent(content, defaultSector)

      return NextResponse.json({
        format: isOfx ? 'OFX' : 'CSV',
        count: parsed.length,
        entries: parsed,
      })
    }

    // Modo 2: Confirmar e salvar conciliação no banco de dados (evitando duplicados por externalId)
    if (action === 'import' && Array.isArray(entries)) {
      const userId = session.user.id
      let importedCount = 0
      let skippedDuplicates = 0

      for (const item of entries as ParsedBankEntry[]) {
        if (!item.amount || item.amount <= 0) continue

        if (item.externalId) {
          const exists = await prisma.transaction.findFirst({
            where: { userId, externalId: item.externalId },
            select: { id: true },
          })
          if (exists) {
            skippedDuplicates++
            continue
          }
        }

        await prisma.transaction.create({
          data: {
            userId,
            type: item.type,
            amount: Number(item.amount),
            description: item.description.slice(0, 180),
            date: new Date(item.date),
            category: item.category || (item.isPersonal ? 'Retirada Pessoal / PF' : 'Conciliação Bancária'),
            businessSector: item.businessSector || defaultSector,
            isPersonal: Boolean(item.isPersonal),
            externalId: item.externalId || null,
          },
        })
        importedCount++
      }

      try {
        await prisma.productEvent.create({
          data: {
            userId,
            event: 'OFX_IMPORTED',
            metadata: JSON.stringify({ importedCount, skippedDuplicates }),
          },
        })
      } catch {
        // ignore
      }

      return NextResponse.json({
        success: true,
        importedCount,
        skippedDuplicates,
      })
    }

    return NextResponse.json({ error: 'Ação inválida' }, { status: 400 })
  } catch (error) {
    console.error('Erro na conciliação bancária OFX/CSV:', error)
    return NextResponse.json({ error: 'Erro interno ao processar extrato bancário' }, { status: 500 })
  }
}

