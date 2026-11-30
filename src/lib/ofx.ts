/**
 * Parser de extratos bancários (OFX e CSV) para conciliação automática do MEI.
 * Classifica automaticamente lançamentos em Receita PJ, Despesa PJ ou Retirada Pessoal (PF/Pró-labore).
 */

export interface ParsedBankEntry {
  externalId: string
  date: string // YYYY-MM-DD
  amount: number
  type: 'INCOME' | 'EXPENSE'
  description: string
  isPersonal: boolean
  category: string
  businessSector: 'SERVICE' | 'COMMERCE' | 'INDUSTRY' | 'TRANSPORT'
}

const PERSONAL_KEYWORDS = [
  'supermercado',
  'ifood',
  'netflix',
  'spotify',
  'farmacia',
  'drogaria',
  'escola',
  'academia',
  'shopping',
  'restaurante',
  'pro-labore',
  'pro labore',
  'retirada pessoal',
  'conta pessoal',
  'transferencia pessoal',
  'lazer',
]

const COMMERCE_KEYWORDS = [
  'mercadoria',
  'fornecedor',
  'estoque',
  'atacado',
  'embalagem',
  'frete',
]

export function classifyBankDescription(
  description: string,
  type: 'INCOME' | 'EXPENSE',
  defaultSector: 'SERVICE' | 'COMMERCE' | 'INDUSTRY' | 'TRANSPORT' = 'SERVICE'
): { isPersonal: boolean; category: string; businessSector: 'SERVICE' | 'COMMERCE' | 'INDUSTRY' | 'TRANSPORT' } {
  const lower = (description || '').toLowerCase()

  const isPersonal =
    type === 'EXPENSE' && PERSONAL_KEYWORDS.some((kw) => lower.includes(kw))

  if (isPersonal) {
    return {
      isPersonal: true,
      category: 'Retirada Pessoal / PF',
      businessSector: defaultSector,
    }
  }

  if (type === 'INCOME') {
    const isCommerce = COMMERCE_KEYWORDS.some((kw) => lower.includes(kw))
    return {
      isPersonal: false,
      category: lower.includes('pix') ? 'Recebimento Pix' : 'Receita Operacional',
      businessSector: isCommerce ? 'COMMERCE' : defaultSector,
    }
  }

  if (lower.includes('das') || lower.includes('simples nacional') || lower.includes('imposto')) {
    return { isPersonal: false, category: 'Impostos / DAS', businessSector: defaultSector }
  }

  if (lower.includes('aluguel') || lower.includes('energia') || lower.includes('internet') || lower.includes('agua') || lower.includes('telefone')) {
    return { isPersonal: false, category: 'Custos Fixos PJ', businessSector: defaultSector }
  }

  return { isPersonal: false, category: 'Despesa Operacional PJ', businessSector: defaultSector }
}

/**
 * Faz o parse de um arquivo OFX (Open Financial Exchange - Nubank, Inter, Itaú, Bradesco, BB, Caixa, Cora, etc.)
 */
export function parseOFXContent(
  content: string,
  defaultSector: 'SERVICE' | 'COMMERCE' | 'INDUSTRY' | 'TRANSPORT' = 'SERVICE'
): ParsedBankEntry[] {
  const entries: ParsedBankEntry[] = []
  const blocks = content.split(/<STMTTRN>/i).slice(1)

  blocks.forEach((rawBlock, idx) => {
    const block = rawBlock.split(/<\/STMTTRN>/i)[0] || rawBlock

    const extractTag = (tag: string): string => {
      const regex = new RegExp(`<${tag}>([^<\\r\\n]+)`, 'i')
      const match = block.match(regex)
      return match ? match[1].trim() : ''
    }

    const trnAmtRaw = extractTag('TRNAMT').replace(',', '.')
    const rawAmount = parseFloat(trnAmtRaw)
    if (Number.isNaN(rawAmount) || rawAmount === 0) return

    const dtPosted = extractTag('DTPOSTED')
    let dateStr = new Date().toISOString().split('T')[0]
    if (dtPosted.length >= 8) {
      const y = dtPosted.slice(0, 4)
      const m = dtPosted.slice(4, 6)
      const d = dtPosted.slice(6, 8)
      dateStr = `${y}-${m}-${d}`
    }

    const fitId = extractTag('FITID') || `OFX-${dateStr}-${idx}-${Math.abs(rawAmount)}`
    const memo = extractTag('MEMO') || extractTag('NAME') || 'Lançamento Bancário OFX'
    const type: 'INCOME' | 'EXPENSE' = rawAmount >= 0 ? 'INCOME' : 'EXPENSE'
    const amount = Math.abs(rawAmount)

    const classification = classifyBankDescription(memo, type, defaultSector)

    entries.push({
      externalId: fitId,
      date: dateStr,
      amount,
      type,
      description: memo,
      ...classification,
    })
  })

  return entries
}

/**
 * Faz o parse de um arquivo CSV bancário (colunas Data, Descrição/Histórico, Valor)
 */
export function parseCSVBankContent(
  content: string,
  defaultSector: 'SERVICE' | 'COMMERCE' | 'INDUSTRY' | 'TRANSPORT' = 'SERVICE'
): ParsedBankEntry[] {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  if (lines.length < 2) return []

  const separator = lines[0].includes(';') ? ';' : ','
  const headers = lines[0]
    .split(separator)
    .map((h) => h.replace(/^"|"$/g, '').trim().toLowerCase())

  const dateIdx = headers.findIndex((h) => h.includes('data') || h.includes('date'))
  const descIdx = headers.findIndex(
    (h) => h.includes('descri') || h.includes('hist') || h.includes('memo') || h.includes('lancamento') || h.includes('titulo')
  )
  const valIdx = headers.findIndex((h) => h.includes('valor') || h.includes('amount') || h.includes('quantia'))

  const entries: ParsedBankEntry[] = []

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(separator).map((c) => c.replace(/^"|"$/g, '').trim())
    if (cols.length < 2) continue

    const rawDate = cols[dateIdx >= 0 ? dateIdx : 0] || ''
    const rawDesc = cols[descIdx >= 0 ? descIdx : 1] || `Lançamento CSV #${i}`
    const rawVal = cols[valIdx >= 0 ? valIdx : cols.length - 1] || '0'

    // Normaliza valor monetário brasileiro ou internacional
    const normalizedVal =
      rawVal.includes(',') && rawVal.includes('.')
        ? rawVal.replace(/\./g, '').replace(',', '.')
        : rawVal.replace(',', '.')

    const parsedVal = parseFloat(normalizedVal.replace(/[^\d.-]/g, ''))
    if (Number.isNaN(parsedVal) || parsedVal === 0) continue

    // Normaliza data DD/MM/YYYY ou YYYY-MM-DD
    let dateStr = new Date().toISOString().split('T')[0]
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(rawDate)) {
      const [d, m, y] = rawDate.split('/')
      dateStr = `${y}-${m}-${d}`
    } else if (/^\d{4}-\d{2}-\d{2}/.test(rawDate)) {
      dateStr = rawDate.slice(0, 10)
    }

    const type: 'INCOME' | 'EXPENSE' = parsedVal >= 0 ? 'INCOME' : 'EXPENSE'
    const amount = Math.abs(parsedVal)
    const classification = classifyBankDescription(rawDesc, type, defaultSector)

    entries.push({
      externalId: `CSV-${dateStr}-${amount.toFixed(2)}-${rawDesc.slice(0, 20)}`,
      date: dateStr,
      amount,
      type,
      description: rawDesc,
      ...classification,
    })
  }

  return entries
}

