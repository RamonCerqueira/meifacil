export interface DasReminderPayload {
  toEmail: string
  userName: string
  document: string
  dasAmount: number
  monthName: string
  year: number
  dueDate: string
  status: 'PENDING' | 'OVERDUE'
}

/**
 * Envia ou simula o envio de e-mail de lembrete do imposto DAS MEI.
 */
export async function sendDasReminderEmail(payload: DasReminderPayload): Promise<{ success: boolean; id?: string; simulated?: boolean }> {
  const apiKey = process.env.RESEND_API_KEY

  const subject = payload.status === 'OVERDUE'
    ? `🚨 URGENTE: Seu DAS MEI de ${payload.monthName}/${payload.year} está em atraso!`
    : `🗓️ Lembrete: Vencimento do DAS MEI de ${payload.monthName}/${payload.year} (Dia 20)`

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #0f172a; padding: 20px; }
          .card { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 16px; padding: 32px; border: 1px solid #e2e8f0; }
          .header { text-align: center; margin-bottom: 24px; }
          .badge { display: inline-block; padding: 6px 12px; border-radius: 9999px; font-weight: 800; font-size: 12px; text-transform: uppercase; }
          .badge-pending { background-color: #fef3c7; color: #92400e; }
          .badge-overdue { background-color: #ffe4e6; color: #9f1239; }
          .amount-box { background: #f1f5f9; border-radius: 12px; padding: 16px; text-align: center; margin: 20px 0; }
          .amount { font-size: 28px; font-weight: 900; color: #4f46e5; margin-top: 4px; }
          .btn { display: block; width: 100%; text-align: center; background: #4f46e5; color: #ffffff; padding: 14px; border-radius: 12px; font-weight: 700; text-decoration: none; margin-top: 24px; }
          .footer { font-size: 11px; text-align: center; color: #64748b; margin-top: 24px; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="header">
            <h2>MEI Fácil — Gestão Fiscal</h2>
            <span class="badge ${payload.status === 'OVERDUE' ? 'badge-overdue' : 'badge-pending'}">
              ${payload.status === 'OVERDUE' ? '⚠️ EM ATRASO' : '⏰ LEMBRETE DE VENCIMENTO'}
            </span>
          </div>

          <p>Olá, <strong>${payload.userName}</strong> (${payload.document || 'MEI/CPF'})!</p>

          <p>
            ${payload.status === 'OVERDUE'
              ? `O imposto DAS referente a <strong>${payload.monthName}/${payload.year}</strong> venceu em <strong>${payload.dueDate}</strong> e consta como pendente no seu painel.`
              : `Lembramos que o imposto DAS de <strong>${payload.monthName}/${payload.year}</strong> vence no dia <strong>${payload.dueDate}</strong>.`}
          </p>

          <div class="amount-box">
            <div style="font-size: 12px; text-transform: uppercase; color: #64748b; font-weight: 700;">Valor a Pagar</div>
            <div class="amount">R$ ${payload.dasAmount.toFixed(2)}</div>
          </div>

          <p style="font-size: 13px; color: #475569;">
            📌 <strong>Como quitar e manter regular:</strong><br/>
            1. Acesse o portal oficial <strong>PGMEI da Receita Federal</strong> ou o app do seu banco.<br/>
            2. Realize o pagamento.<br/>
            3. Registre o <strong>Código de Autenticação</strong> no MEI Fácil para comprovação jurídica.
          </p>

          <a href="${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/fiscal" class="btn">
            Acessar Módulo Fiscal & Registrar Pagamento →
          </a>

          <div class="footer">
            Este é um e-mail automático enviado pelo MEI Fácil para ajudar a manter seu CNPJ regularizado perante a Receita Federal.
          </div>
        </div>
      </body>
    </html>
  `

  if (!apiKey) {
    console.log(`[SIMULAÇÃO E-MAIL MEI FÁCIL] Enviado para ${payload.toEmail}: ${subject}`)
    return { success: true, simulated: true }
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'MEI Fácil <alertas@meifacil.com.br>',
        to: [payload.toEmail],
        subject,
        html: htmlContent,
      }),
    })

    if (!res.ok) {
      const err = await res.json()
      console.error('[E-MAIL ERROR]', err)
      return { success: false }
    }

    const data = await res.json()
    return { success: true, id: data.id }
  } catch (error) {
    console.error('[E-MAIL EXCEPTION]', error)
    return { success: false }
  }
}

export interface PasswordResetEmailPayload {
  toEmail: string
  userName: string
  token: string
  resetUrl: string
}

/**
 * Envia o e-mail de recuperação de senha via Resend com código/token de 6 dígitos e link direto.
 */
export async function sendPasswordResetEmail(
  payload: PasswordResetEmailPayload
): Promise<{ success: boolean; id?: string; simulated?: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY
  const fromAddress = process.env.RESEND_FROM_EMAIL || 'MEI Fácil <onboarding@resend.dev>'

  const subject = `🔐 Código de Recuperação de Senha: ${payload.token} — MEI Fácil`

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #0f172a; padding: 20px; }
          .card { max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 20px; padding: 32px; border: 1px solid #e2e8f0; }
          .header { text-align: center; margin-bottom: 24px; }
          .badge { display: inline-block; padding: 6px 14px; border-radius: 9999px; font-weight: 800; font-size: 11px; text-transform: uppercase; background-color: #eef2ff; color: #4f46e5; }
          .token-box { background: #0f172a; border-radius: 16px; padding: 20px; text-align: center; margin: 24px 0; }
          .token-label { font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700; letter-spacing: 0.08em; }
          .token-code { font-size: 34px; font-weight: 900; color: #ffffff; letter-spacing: 0.25em; font-family: monospace; margin-top: 6px; }
          .btn { display: block; width: 100%; box-sizing: border-box; text-align: center; background: #4f46e5; color: #ffffff !important; padding: 14px 20px; border-radius: 12px; font-weight: 800; text-decoration: none; margin-top: 20px; }
          .footer { font-size: 11px; text-align: center; color: #64748b; margin-top: 24px; line-height: 1.5; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="header">
            <span class="badge">Segurança da Conta</span>
            <h2 style="margin: 12px 0 4px;">Redefinição de Senha — MEI Fácil</h2>
          </div>

          <p>Olá, <strong>${payload.userName || 'Empreendedor MEI'}</strong>!</p>
          <p>Recebemos uma solicitação para redefinir a senha da sua conta no <strong>MEI Fácil</strong>. Utilize o código de verificação de 6 dígitos abaixo ou clique no botão para criar uma nova senha:</p>

          <div class="token-box">
            <div class="token-label">Seu Token de Verificação (Válido por 30 min)</div>
            <div class="token-code">${payload.token}</div>
          </div>

          <a href="${payload.resetUrl}" class="btn">
            Redefinir Minha Senha Agora →
          </a>

          <p style="font-size: 12px; color: #475569; margin-top: 20px;">
            Se você não solicitou a troca de senha, ignore este e-mail com segurança. Sua senha atual continuará funcionando normalmente.
          </p>

          <div class="footer">
            MEI Fácil — O Copiloto Financeiro do MEI<br/>
            Segurança criptografada e proteção LGPD.
          </div>
        </div>
      </body>
    </html>
  `

  if (!apiKey) {
    console.log(
      `[SIMULAÇÃO RESEND - RECUPERAÇÃO DE SENHA] Para: ${payload.toEmail} | Token: ${payload.token} | Link: ${payload.resetUrl}`
    )
    return { success: true, simulated: true }
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [payload.toEmail],
        subject,
        html: htmlContent,
      }),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      console.error('[RESEND PASSWORD RESET ERROR]', err)
      return { success: false, error: err?.message || 'Falha ao enviar e-mail via Resend' }
    }

    const data = await res.json()
    return { success: true, id: data.id }
  } catch (error) {
    console.error('[RESEND PASSWORD RESET EXCEPTION]', error)
    return { success: false, error: 'Erro de conexão com Resend API' }
  }
}
