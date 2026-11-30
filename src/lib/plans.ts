export type PlanType = 'FREE' | 'PRO' | 'PREMIUM'

export interface PlanLimits {
  maxClients: number
  maxServices: number
  maxTransactions: number
  maxReceipts: number
  canExportPDF: boolean
  canUseAdvancedReports: boolean
  canUseProjectedCashflow: boolean
  canUsePixBilling: boolean
  canImportOFX: boolean
  canInviteAccountant: boolean
  hasEmailSupport: boolean
  hasPrioritySupport: boolean
}

/**
 * DADOS OFICIAIS DO RECEBEDOR PIX (ASSINATURA DIRETA SEM TAXA DE INTERMEDIAÇÃO)
 */
export const SUBSCRIPTION_PIX_RECEIVER = {
  pixKey: '03207834566',
  pixKeyFormatted: '032.078.345-66 (CPF)',
  beneficiaryName: 'RAMON SANTOS CERQUEIRA',
  bankName: 'Caixa Econômica Federal',
  city: 'BRASIL',
}

/**
 * REGRAS COMERCIAIS DE ALTA CONVERSÃO:
 * O Plano Grátis serve apenas como degustação (7 lançamentos e 1 recibo).
 * Qualquer operação real do dia a dia (Cobrar Pix no WhatsApp, Dossiê Contador,
 * Projeção 60/90 dias, Importar OFX e Recibos Ilimitados) exige assinatura PRO ou PREMIUM.
 */
export const PLAN_LIMITS: Record<PlanType, PlanLimits> = {
  FREE: {
    maxClients: 3,
    maxServices: 2,
    maxTransactions: 7, // Degustação rápida: no 8º lançamento já pede upgrade
    maxReceipts: 1,     // Apenas 1 recibo de teste
    canExportPDF: true,
    canUseAdvancedReports: false,
    canUseProjectedCashflow: false,
    canUsePixBilling: false,
    canImportOFX: false,
    canInviteAccountant: false,
    hasEmailSupport: false,
    hasPrioritySupport: false,
  },
  PRO: {
    maxClients: Infinity,
    maxServices: Infinity,
    maxTransactions: Infinity,
    maxReceipts: Infinity,
    canExportPDF: true,
    canUseAdvancedReports: true,
    canUseProjectedCashflow: true,
    canUsePixBilling: true,
    canImportOFX: true,
    canInviteAccountant: false,
    hasEmailSupport: true,
    hasPrioritySupport: true,
  },
  PREMIUM: {
    maxClients: Infinity,
    maxServices: Infinity,
    maxTransactions: Infinity,
    maxReceipts: Infinity,
    canExportPDF: true,
    canUseAdvancedReports: true,
    canUseProjectedCashflow: true,
    canUsePixBilling: true,
    canImportOFX: true,
    canInviteAccountant: true,
    hasEmailSupport: true,
    hasPrioritySupport: true,
  },
}

export const PLAN_PRICES = {
  FREE: 0,
  PRO: 39.90,            // R$ 39,90/mês (Ticket saudável e altamente lucrativo)
  PRO_ANNUAL: 297.00,    // R$ 297,00/ano à vista no Pix (equivale a R$ 24,75/mês - 38% OFF)
  PREMIUM: 69.90,        // R$ 69,90/mês (Automação Total + NFS-e + Dossiê Contador/Crédito)
  PREMIUM_ANNUAL: 497.00,// R$ 497,00/ano à vista no Pix (equivale a R$ 41,41/mês)
}

export function checkFeatureAccess(
  userPlan: PlanType,
  feature: keyof PlanLimits
): boolean {
  return PLAN_LIMITS[userPlan][feature] as boolean
}

export function checkLimitAccess(
  userPlan: PlanType,
  feature: keyof PlanLimits,
  currentCount: number
): boolean {
  const limit = PLAN_LIMITS[userPlan][feature] as number
  return currentCount < limit
}

export function getRemainingLimit(
  userPlan: PlanType,
  feature: keyof PlanLimits,
  currentCount: number
): number {
  const limit = PLAN_LIMITS[userPlan][feature] as number
  if (limit === Infinity) return Infinity
  return Math.max(0, limit - currentCount)
}

export function getPlanFeatures(plan: PlanType): string[] {
  const limits = PLAN_LIMITS[plan]
  const features: string[] = []

  if (limits.maxClients === Infinity) {
    features.push('Clientes ilimitados')
  } else {
    features.push(`Apenas ${limits.maxClients} clientes (Degustação)`)
  }

  if (limits.maxTransactions === Infinity) {
    features.push('Lançamentos financeiros ilimitados')
  } else {
    features.push(`Limite de ${limits.maxTransactions} lançamentos/mês`)
  }

  if (limits.maxReceipts === Infinity) {
    features.push('Cobranças Pix e Recibos PDF ilimitados')
  } else {
    features.push(`Apenas ${limits.maxReceipts} recibo de teste`)
  }

  if (limits.canUseProjectedCashflow) {
    features.push('Fluxo de Caixa Projetado 30/60/90 dias')
  }

  if (limits.canImportOFX) {
    features.push('Conciliação Bancária Automática OFX/CSV')
  }

  if (limits.canUseAdvancedReports) {
    features.push('Dossiê PDF para Contador e Crédito Bancário')
  }

  return features
}
