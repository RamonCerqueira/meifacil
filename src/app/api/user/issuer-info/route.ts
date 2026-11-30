import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Nao autorizado' }, { status: 401 })
    }
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        name: true,
        email: true,
        issuerName: true,
        issuerDocument: true,
        issuerAddress: true,
        logoUrl: true,
        cpfCnpj: true,
        defaultSector: true,
        openingDate: true,
        initialBalance: true,
        monthlyGoal: true,
        pixKey: true,
        whatsappPhone: true,
        whatsappOptIn: true,
        acquisitionChannel: true,
        onboardingCompletedAt: true,
        nfseEnvironment: true,
        nfseMunicipalityCode: true,
        nfseCredenciado: true,
        plan: true,
      },
    })
    return NextResponse.json(user ? {
      ...user,
      initialBalance: user.initialBalance ? Number(user.initialBalance) : 0,
      monthlyGoal: user.monthlyGoal ? Number(user.monthlyGoal) : 0,
    } : null)
  } catch (error) {
    console.error('Erro ao buscar dados do emissor:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Nao autorizado' }, { status: 401 })
    }
    const body = await request.json()
    const {
      name,
      document,
      address,
      openingDate,
      defaultSector,
      initialBalance,
      monthlyGoal,
      pixKey,
      whatsappPhone,
      whatsappOptIn,
      acquisitionChannel,
      nfseEnvironment,
      nfseMunicipalityCode,
      nfseCredenciado,
    } = body
    if (!name || !document || !address) {
      return NextResponse.json({ error: 'Todos os campos sao obrigatorios' }, { status: 400 })
    }
    const cleanDocument = String(document).replace(/\D/g, '')
    if (cleanDocument.length !== 11 && cleanDocument.length !== 14) {
      return NextResponse.json({ error: 'Informe um CPF (11 dígitos) ou CNPJ válido (14 dígitos).' }, { status: 400 })
    }
    if (defaultSector && !['SERVICE', 'COMMERCE', 'INDUSTRY', 'TRANSPORT'].includes(defaultSector)) {
      return NextResponse.json({ error: 'Setor de atuação inválido.' }, { status: 400 })
    }
    const parsedOpeningDate = openingDate ? new Date(openingDate) : null
    if (parsedOpeningDate && Number.isNaN(parsedOpeningDate.getTime())) {
      return NextResponse.json({ error: 'Data de abertura inválida.' }, { status: 400 })
    }

    const extraFields: Record<string, unknown> = {}
    if (initialBalance !== undefined) extraFields.initialBalance = Number(initialBalance) || 0
    if (monthlyGoal !== undefined) extraFields.monthlyGoal = monthlyGoal ? Number(monthlyGoal) : null
    if (pixKey !== undefined) extraFields.pixKey = pixKey?.trim() || null
    if (whatsappPhone !== undefined) extraFields.whatsappPhone = whatsappPhone?.trim() || null
    if (whatsappOptIn !== undefined) extraFields.whatsappOptIn = Boolean(whatsappOptIn)
    if (acquisitionChannel !== undefined) extraFields.acquisitionChannel = acquisitionChannel || null
    if (nfseEnvironment !== undefined) extraFields.nfseEnvironment = nfseEnvironment
    if (nfseMunicipalityCode !== undefined) extraFields.nfseMunicipalityCode = nfseMunicipalityCode?.trim() || null
    if (nfseCredenciado !== undefined) extraFields.nfseCredenciado = Boolean(nfseCredenciado)

    await prisma.user.upsert({
      where: { id: session.user.id },
      update: {
        issuerName: name,
        issuerDocument: cleanDocument,
        issuerAddress: address,
        cpfCnpj: cleanDocument,
        openingDate: parsedOpeningDate,
        ...(defaultSector ? { defaultSector } : {}),
        ...extraFields,
      },
      create: {
        id: session.user.id,
        email: session.user.email || `${session.user.id}@meifacil.local`,
        name: session.user.name || 'MEI Empreendedor',
        issuerName: name,
        issuerDocument: cleanDocument,
        issuerAddress: address,
        cpfCnpj: cleanDocument,
        openingDate: parsedOpeningDate,
        ...(defaultSector ? { defaultSector } : {}),
        ...extraFields,
      },
    })
    return NextResponse.json({ message: 'Informacoes do emissor atualizadas com sucesso' })
  } catch (error) {
    console.error('Erro ao atualizar informacoes do emissor:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Nao autorizado' }, { status: 401 })
    }
    const body = await request.json()
    const {
      cpfCnpj,
      issuerName,
      issuerAddress,
      defaultSector,
      openingDate,
      initialBalance,
      monthlyGoal,
      pixKey,
      whatsappPhone,
      whatsappOptIn,
      acquisitionChannel,
      onboardingCompleted,
      nfseEnvironment,
      nfseMunicipalityCode,
      nfseCredenciado,
    } = body
    const updateData: Record<string, unknown> = {}
    if (cpfCnpj) {
      const clean = String(cpfCnpj).replace(/\D/g, '')
      updateData.cpfCnpj = clean
      updateData.issuerDocument = clean
    }
    if (issuerName) updateData.issuerName = issuerName
    if (issuerAddress) updateData.issuerAddress = issuerAddress
    if (defaultSector) updateData.defaultSector = defaultSector
    if (openingDate) updateData.openingDate = new Date(openingDate)
    if (initialBalance !== undefined) updateData.initialBalance = Number(initialBalance) || 0
    if (monthlyGoal !== undefined) updateData.monthlyGoal = monthlyGoal ? Number(monthlyGoal) : null
    if (pixKey !== undefined) updateData.pixKey = pixKey?.trim() || null
    if (whatsappPhone !== undefined) updateData.whatsappPhone = whatsappPhone?.trim() || null
    if (whatsappOptIn !== undefined) updateData.whatsappOptIn = Boolean(whatsappOptIn)
    if (acquisitionChannel !== undefined) updateData.acquisitionChannel = acquisitionChannel || null
    if (onboardingCompleted) updateData.onboardingCompletedAt = new Date()
    if (nfseEnvironment !== undefined) updateData.nfseEnvironment = nfseEnvironment
    if (nfseMunicipalityCode !== undefined) updateData.nfseMunicipalityCode = nfseMunicipalityCode?.trim() || null
    if (nfseCredenciado !== undefined) updateData.nfseCredenciado = Boolean(nfseCredenciado)

    await prisma.user.upsert({
      where: { id: session.user.id },
      update: updateData,
      create: {
        id: session.user.id,
        email: session.user.email || `${session.user.id}@meifacil.local`,
        name: session.user.name || 'MEI Empreendedor',
        ...updateData,
      },
    })
    return NextResponse.json({ success: true, message: 'Dados MEI atualizados.' })
  } catch (error: any) {
    console.error('Erro ao salvar onboarding MEI:', error)
    if (error?.code === 'P2002') {
      return NextResponse.json({ error: 'Este CPF/CNPJ já está cadastrado em outra conta.' }, { status: 400 })
    }
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
