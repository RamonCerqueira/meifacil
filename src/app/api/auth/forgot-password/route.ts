import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { prisma } from '@/lib/prisma'
import { sendPasswordResetEmail } from '@/lib/email'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const rawIdentifier = String(body.identifier || body.email || '').trim()

    if (!rawIdentifier) {
      return NextResponse.json(
        { error: 'Informe seu e-mail ou CPF/CNPJ cadastrado.' },
        { status: 400 }
      )
    }

    const isEmail = rawIdentifier.includes('@')
    const cleanDigits = rawIdentifier.replace(/\D/g, '')

    const user = await prisma.user.findFirst({
      where: isEmail
        ? { email: rawIdentifier.toLowerCase() }
        : { cpfCnpj: cleanDigits },
      select: {
        id: true,
        name: true,
        email: true,
      },
    })

    // Por segurança contra enumeração de contas, retornamos mensagem amigável,
    // mas também devolvemos o e-mail mascarado quando localizado.
    if (!user || !user.email) {
      return NextResponse.json({
        success: true,
        message:
          'Se a conta existir em nossa base, enviamos um código de 6 dígitos para o e-mail cadastrado.',
      })
    }

    // Gera token numérico seguro de 6 dígitos (ex: 482910)
    const token = crypto.randomInt(100000, 999999).toString()
    const expires = new Date(Date.now() + 30 * 60 * 1000) // 30 minutos
    const identifierKey = `pwd-reset:${user.email.toLowerCase()}`

    // Remove tokens anteriores desse mesmo e-mail e grava o novo no VerificationToken
    await prisma.verificationToken.deleteMany({
      where: { identifier: identifierKey },
    })

    await prisma.verificationToken.create({
      data: {
        identifier: identifierKey,
        token,
        expires,
      },
    })

    const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000'
    const resetUrl = `${baseUrl}/reset-password?email=${encodeURIComponent(
      user.email
    )}&token=${encodeURIComponent(token)}`

    const emailResult = await sendPasswordResetEmail({
      toEmail: user.email,
      userName: user.name || 'Empreendedor MEI',
      token,
      resetUrl,
    })

    if (!emailResult.success) {
      return NextResponse.json(
        {
          error:
            emailResult.error ||
            'Não foi possível enviar o e-mail de recuperação. Verifique a chave RESEND_API_KEY.',
        },
        { status: 502 }
      )
    }

    const [localPart, domainPart] = user.email.split('@')
    const maskedEmail =
      localPart.length > 2
        ? `${localPart.slice(0, 2)}***@${domainPart}`
        : `***@${domainPart}`

    return NextResponse.json({
      success: true,
      email: user.email,
      maskedEmail,
      simulated: Boolean(emailResult.simulated),
      // Em modo simulado (sem RESEND_API_KEY em dev), retorna devToken para facilitar o teste local
      ...(emailResult.simulated ? { devToken: token } : {}),
      message: `Enviamos o código de 6 dígitos para ${maskedEmail}.`,
    })
  } catch (error) {
    console.error('Erro em POST /api/auth/forgot-password:', error)
    return NextResponse.json(
      { error: 'Erro interno ao processar recuperação de senha.' },
      { status: 500 }
    )
  }
}
