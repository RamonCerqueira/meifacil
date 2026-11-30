/**
 * Utilitário de geração de Payload Pix (BR Code / EMV® QRCPS-MPM) padrão Banco Central do Brasil
 * e links diretos de cobrança via WhatsApp para MEIs.
 */

function formatEMVField(id: string, value: string): string {
  const len = value.length.toString().padStart(2, '0')
  return `${id}${len}${value}`
}

function calculateCRC16(payload: string): string {
  let crc = 0xffff
  const polynomial = 0x1021

  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ polynomial) & 0xffff
      } else {
        crc = (crc << 1) & 0xffff
      }
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, '0')
}

export function sanitizePixText(text: string, maxLen: number): string {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .trim()
    .slice(0, maxLen)
    .toUpperCase()
}

export interface PixPayloadInput {
  pixKey: string
  merchantName: string
  merchantCity?: string
  amount?: number
  txid?: string
  description?: string
}

/**
 * Gera o código Pix Copia e Cola (BR Code estático) válido em todos os bancos brasileiros.
 */
export function generatePixCopyPaste({
  pixKey,
  merchantName,
  merchantCity = 'SAO PAULO',
  amount,
  txid = '***',
  description,
}: PixPayloadInput): string {
  const cleanKey = pixKey.trim()
  const gui = formatEMVField('00', 'br.gov.bcb.pix')
  const keyField = formatEMVField('01', cleanKey)
  const descField = description ? formatEMVField('02', sanitizePixText(description, 25)) : ''
  const merchantAccountInfo = formatEMVField('26', `${gui}${keyField}${descField}`)

  const payloadFormat = formatEMVField('00', '01')
  const merchantCategoryCode = formatEMVField('52', '0000')
  const transactionCurrency = formatEMVField('53', '986') // BRL
  const transactionAmount =
    amount && amount > 0 ? formatEMVField('54', amount.toFixed(2)) : ''
  const countryCode = formatEMVField('58', 'BR')
  const nameField = formatEMVField('59', sanitizePixText(merchantName || 'MEI EMPREENDEDOR', 25) || 'MEI')
  const cityField = formatEMVField('60', sanitizePixText(merchantCity || 'BRASIL', 15) || 'BRASIL')

  const cleanTxid = txid === '***' ? '***' : sanitizePixText(txid, 25).replace(/\s+/g, '') || '***'
  const additionalDataField = formatEMVField('62', formatEMVField('05', cleanTxid))

  const basePayload = `${payloadFormat}${merchantAccountInfo}${merchantCategoryCode}${transactionCurrency}${transactionAmount}${countryCode}${nameField}${cityField}${additionalDataField}6304`
  const crc = calculateCRC16(basePayload)

  return `${basePayload}${crc}`
}

/**
 * Gera URL de cobrança via WhatsApp com mensagem formatada, vencimento e código Pix Copia e Cola.
 */
export function buildWhatsAppChargeUrl(params: {
  phone?: string
  clientName: string
  issuerName: string
  description: string
  amount: number
  dueDate?: string | Date | null
  pixPayload?: string
  pixKey?: string
}): string {
  const cleanPhone = (params.phone || '').replace(/\D/g, '')
  const formattedPhone = cleanPhone
    ? cleanPhone.startsWith('55')
      ? cleanPhone
      : `55${cleanPhone}`
    : ''

  const formattedAmount = params.amount.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  const dueStr = params.dueDate
    ? new Date(params.dueDate).toLocaleDateString('pt-BR')
    : 'à vista'

  const lines = [
    `Olá, *${params.clientName}*! Tudo bem?`,
    ``,
    `Segue o lembrete de pagamento referente a *${params.description}* emitido por *${params.issuerName}*:`,
    `💰 *Valor:* R$ ${formattedAmount}`,
    `📅 *Vencimento:* ${dueStr}`,
  ]

  if (params.pixKey) {
    lines.push(`🔑 *Chave Pix:* ${params.pixKey}`)
  }

  if (params.pixPayload) {
    lines.push(``, `📋 *Pix Copia e Cola:*`, params.pixPayload)
  }

  lines.push(``, `Qualquer dúvida, estou à disposição!`)

  const text = encodeURIComponent(lines.join('\n'))
  return formattedPhone
    ? `https://wa.me/${formattedPhone}?text=${text}`
    : `https://wa.me/?text=${text}`
}

