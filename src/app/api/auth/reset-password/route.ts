import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const rawIdentifier = String(body.email || body.identifier || '').trim()
    const token = String(body.token || '').trim()
    const newPassword = String(body.password || '')

    if (!rawIdentifier || !token || !newPassword) {
      return NextResponse.json(
        { error: 'E-mail/CPF/CNPJ, código de 6 dígitos e nova senha são obrigatórios.' },
        { status: 400 }
      )
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: 'A nova senha deve ter pelo menos 6 caracteres.' },
        { status: 400 }
      )
    }

    const isEmail = rawIdentifier.includes('@')
    const cleanDigits = rawIdentifier.replace(/\D/g, '')

    const user = await prisma.user.findFirst({
      where: isEmail
        ? { email: rawIdentifier.toLowerCase() }
        : { cpfCnpj: cleanDigits },
      select: { id: true, email: true },
    })

    if (!user || !user.email) {
      return NextResponse.json(
        { error: 'Código inválido ou expirado.' },
        { status: 400 }
      )
    }

    const identifierKey = `pwd-reset:${user.email.toLowerCase()}`

    const record = await prisma.verificationToken.findFirst({
      where: {
        identifier: identifierKey,
        token,
      },
    })

    if (!record) {
      return NextResponse.json(
        { error: 'Código de verificação inválido. Confira os 6 dígitos enviados por e-mail.' },
        { status: 400 }
      )
    }

    if (new Date(record.expires) < new Date()) {
      await prisma.verificationToken.deleteMany({
        where: { identifier: identifierKey },
      })
      return NextResponse.json(
        { error: 'Este código expirou (validade de 30 minutos). Solicite um novo código.' },
        { status: 400 }
      )
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12)

    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    })

    // Invalida o token após o uso
    await prisma.verificationToken.deleteMany({
      where: { identifier: identifierKey },
    })

    return NextResponse.json({
      success: true,
      message: 'Senha redefinida com sucesso! Você já pode entrar na sua conta.',
    })
  } catch (error) {
    console.error('Erro em POST /api/auth/reset-password:', error)
    return NextResponse.json(
      { error: 'Erro interno ao redefinir senha.' },
      { status: 500 }
    )
  }
}
