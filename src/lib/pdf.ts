import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'

interface ReceiptTransaction {
  id: string
  type: string
  description: string
  amount: number
  date: string | Date
  clientId?: string
  serviceId?: string
}

interface ReceiptClient {
  name: string
  cpfCnpj?: string
  address?: string
}

interface ReceiptService {
  name: string
  description?: string
  price?: number
}

interface ReceiptData {
  transaction: ReceiptTransaction
  client?: ReceiptClient
  service?: ReceiptService
  companyInfo: {
    name: string
    cnpj: string
    address: string
    phone: string
    email: string
  }
}

export async function generateReceiptPDF(data: ReceiptData): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create()
  const page = pdfDoc.addPage([595, 842]) // A4 size
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

  const { width, height } = page.getSize()
  const margin = 50

  // Header
  page.drawText('RECIBO DE PRESTAÇÃO DE SERVIÇOS', {
    x: margin,
    y: height - 80,
    size: 18,
    font: boldFont,
    color: rgb(0, 0, 0),
  })

  // Company Info
  let yPosition = height - 120
  page.drawText('DADOS DO PRESTADOR:', {
    x: margin,
    y: yPosition,
    size: 12,
    font: boldFont,
  })

  yPosition -= 25
  page.drawText(`Nome: ${data.companyInfo.name}`, {
    x: margin,
    y: yPosition,
    size: 10,
    font,
  })

  yPosition -= 20
  page.drawText(`CNPJ: ${data.companyInfo.cnpj}`, {
    x: margin,
    y: yPosition,
    size: 10,
    font,
  })

  yPosition -= 20
  page.drawText(`Endereço: ${data.companyInfo.address}`, {
    x: margin,
    y: yPosition,
    size: 10,
    font,
  })

  yPosition -= 20
  page.drawText(`Telefone: ${data.companyInfo.phone}`, {
    x: margin,
    y: yPosition,
    size: 10,
    font,
  })

  yPosition -= 20
  page.drawText(`E-mail: ${data.companyInfo.email}`, {
    x: margin,
    y: yPosition,
    size: 10,
    font,
  })

  // Client Info
  yPosition -= 40
  page.drawText('DADOS DO CLIENTE:', {
    x: margin,
    y: yPosition,
    size: 12,
    font: boldFont,
  })

  if (data.client) {
    yPosition -= 25
    page.drawText(`Nome: ${data.client.name}`, {
      x: margin,
      y: yPosition,
      size: 10,
      font,
    })

    if (data.client.cpfCnpj) {
      yPosition -= 20
      page.drawText(`CPF/CNPJ: ${data.client.cpfCnpj}`, {
        x: margin,
        y: yPosition,
        size: 10,
        font,
      })
    }

    if (data.client.address) {
      yPosition -= 20
      page.drawText(`Endereço: ${data.client.address}`, {
        x: margin,
        y: yPosition,
        size: 10,
        font,
      })
    }
  } else {
    yPosition -= 25
    page.drawText('Cliente não especificado', {
      x: margin,
      y: yPosition,
      size: 10,
      font,
    })
  }

  // Service Info
  yPosition -= 40
  page.drawText('DESCRIÇÃO DO SERVIÇO:', {
    x: margin,
    y: yPosition,
    size: 12,
    font: boldFont,
  })

  yPosition -= 25
  page.drawText(data.transaction.description, {
    x: margin,
    y: yPosition,
    size: 10,
    font,
  })

  if (data.service) {
    yPosition -= 20
    page.drawText(`Serviço: ${data.service.name}`, {
      x: margin,
      y: yPosition,
      size: 10,
      font,
    })
  }

  // Amount and Date
  yPosition -= 40
  page.drawText('VALOR E DATA:', {
    x: margin,
    y: yPosition,
    size: 12,
    font: boldFont,
  })

  yPosition -= 25
  page.drawText(`Valor: R$ ${data.transaction.amount.toFixed(2)}`, {
    x: margin,
    y: yPosition,
    size: 12,
    font: boldFont,
    color: rgb(0, 0.5, 0),
  })

  yPosition -= 25
  page.drawText(`Data: ${new Date(data.transaction.date).toLocaleDateString('pt-BR')}`, {
    x: margin,
    y: yPosition,
    size: 10,
    font,
  })

  // Footer
  yPosition = 150
  page.drawText('Este recibo foi gerado automaticamente pelo sistema MEI Fácil.', {
    x: margin,
    y: yPosition,
    size: 8,
    font,
    color: rgb(0.5, 0.5, 0.5),
  })

  yPosition -= 20
  page.drawText(`Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`, {
    x: margin,
    y: yPosition,
    size: 8,
    font,
    color: rgb(0.5, 0.5, 0.5),
  })

  // Receipt number
  const receiptNumber = `REC-${Date.now()}`
  page.drawText(`Número do recibo: ${receiptNumber}`, {
    x: width - 200,
    y: height - 50,
    size: 10,
    font,
  })

  return await pdfDoc.save()
}

export function downloadPDF(pdfBytes: Uint8Array, filename: string) {
  const blob = new Blob([pdfBytes as any], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export interface AccountantDossierData {
  targetYear: number
  user: {
    name?: string
    cpfCnpj?: string
    openingDate?: string
    defaultSector?: string
  }
  tetoStatus: {
    annualLimit: number
    grossRevenueYear: number
    remainingAmount: number
    usedPercentage: number
  }
  irpfResult: {
    totalRevenue: number
    totalExpenses: number
    exemptProfit: number
    accountingProfit: number
    taxableIncome: number
  }
  purchaseLimit: {
    totalExpenses: number
    purchaseLimit: number
    usedPercentageOfRevenue: number
  }
  dasnSummary: {
    serviceRevenue: number
    commerceIndustryRevenue: number
    totalRevenue: number
  }
  paidMonthsCount: number
}

/**
 * Gera o Dossiê Financeiro e Fiscal em PDF para Contador, Bancos e Análise de Crédito MEI.
 */
export async function generateAccountantDossierPDF(data: AccountantDossierData): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create()
  const page = pdfDoc.addPage([595, 842]) // A4
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

  const { height } = page.getSize()
  const margin = 48
  let y = height - 60

  const fmtBRL = (val: number) =>
    `R$ ${(val || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  page.drawText('DOSSIE CONTABIL E FINANCEIRO DO MEI', {
    x: margin,
    y,
    size: 16,
    font: boldFont,
    color: rgb(0.18, 0.2, 0.55),
  })

  y -= 18
  page.drawText(`Ano-Calendario Fiscal: ${data.targetYear} | Documento para Contador, Bancos e Credito`, {
    x: margin,
    y,
    size: 9,
    font,
    color: rgb(0.35, 0.38, 0.45),
  })

  // 1. Identificação do Contribuinte
  y -= 32
  page.drawText('1. IDENTIFICACAO DO MICROEMPREENDEDOR INDIVIDUAL (SIMEI)', {
    x: margin,
    y,
    size: 11,
    font: boldFont,
  })
  y -= 18
  page.drawText(`Razao Social / Titular: ${data.user.name || 'MEI Empreendedor'}`, { x: margin, y, size: 10, font })
  y -= 15
  page.drawText(`CNPJ / CPF: ${data.user.cpfCnpj || 'Nao informado'}`, { x: margin, y, size: 10, font })
  y -= 15
  page.drawText(`Setor Principal: ${data.user.defaultSector || 'SERVICE'} | Guias DAS Quitadas no Ano: ${data.paidMonthsCount}/12`, {
    x: margin,
    y,
    size: 10,
    font,
  })

  // 2. Resumo para Declaração Anual DASN-SIMEI
  y -= 32
  page.drawText('2. CONSOLIDADO PARA DECLARACAO ANUAL (DASN-SIMEI)', {
    x: margin,
    y,
    size: 11,
    font: boldFont,
  })
  y -= 18
  page.drawText(`Receita Bruta de Prestacao de Servicos (ISS): ${fmtBRL(data.dasnSummary.serviceRevenue)}`, {
    x: margin,
    y,
    size: 10,
    font,
  })
  y -= 15
  page.drawText(`Receita Bruta de Comercio / Industria (ICMS): ${fmtBRL(data.dasnSummary.commerceIndustryRevenue)}`, {
    x: margin,
    y,
    size: 10,
    font,
  })
  y -= 15
  page.drawText(`Receita Bruta Total Auferida no Ano: ${fmtBRL(data.dasnSummary.totalRevenue)}`, {
    x: margin,
    y,
    size: 10,
    font: boldFont,
  })
  y -= 15
  page.drawText(`Limite Anual Aplicavel: ${fmtBRL(data.tetoStatus.annualLimit)} (${data.tetoStatus.usedPercentage.toFixed(1)}% utilizado | Margem: ${fmtBRL(data.tetoStatus.remainingAmount)})`, {
    x: margin,
    y,
    size: 9.5,
    font,
  })

  // 3. Apuração de Lucro Isento e Tributável (IRPF Pessoa Física)
  y -= 32
  page.drawText('3. APURACAO DE LUCRO E ISENCAO IRPF (LC 123/2006 - ART. 14)', {
    x: margin,
    y,
    size: 11,
    font: boldFont,
  })
  y -= 18
  page.drawText(`(+) Receita Bruta Total Anual: ${fmtBRL(data.irpfResult.totalRevenue)}`, { x: margin, y, size: 10, font })
  y -= 15
  page.drawText(`(-) Despesas Operacionais Comprovadas (PJ): ${fmtBRL(data.irpfResult.totalExpenses)}`, {
    x: margin,
    y,
    size: 10,
    font,
  })
  y -= 15
  page.drawText(`(=) Lucro Contabil Efetivo: ${fmtBRL(data.irpfResult.accountingProfit)}`, {
    x: margin,
    y,
    size: 10,
    font: boldFont,
  })
  y -= 15
  page.drawText(`Parcela Isenta e Nao Tributavel no IRPF (Presuncao Legal): ${fmtBRL(data.irpfResult.exemptProfit)}`, {
    x: margin,
    y,
    size: 10,
    font: boldFont,
    color: rgb(0.05, 0.45, 0.25),
  })
  y -= 15
  page.drawText(`Parcela Tributavel na Decl. Ajuste Anual PF: ${fmtBRL(data.irpfResult.taxableIncome)}`, {
    x: margin,
    y,
    size: 10,
    font,
  })

  // 4. Conformidade e Limite de Compras (80%)
  y -= 32
  page.drawText('4. INDICADORES DE REGULARIDADE E LIMITE DE COMPRAS (80%)', {
    x: margin,
    y,
    size: 11,
    font: boldFont,
  })
  y -= 18
  page.drawText(`Limite Legal de Compras/Despesas (80% da Receita): ${fmtBRL(data.purchaseLimit.purchaseLimit)}`, {
    x: margin,
    y,
    size: 10,
    font,
  })
  y -= 15
  page.drawText(`Indice de Comprometimento Operacional: ${data.purchaseLimit.usedPercentageOfRevenue.toFixed(1)}% da receita bruta`, {
    x: margin,
    y,
    size: 10,
    font,
  })

  y = 95
  page.drawText('Relatorio emitido pelo Copiloto Financeiro MEI Facil — Pronto para conferencia contabil e comprovacao de renda.', {
    x: margin,
    y,
    size: 8.5,
    font,
    color: rgb(0.45, 0.45, 0.45),
  })
  y -= 14
  page.drawText(`Data de emissao: ${new Date().toLocaleDateString('pt-BR')} as ${new Date().toLocaleTimeString('pt-BR')}`, {
    x: margin,
    y,
    size: 8,
    font,
    color: rgb(0.5, 0.5, 0.5),
  })

  return await pdfDoc.save()
}

