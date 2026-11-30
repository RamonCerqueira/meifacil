'use client'

import { TrendingUp, Info } from 'lucide-react'

interface MonthlyRevenue {
  monthName: string
  revenue: number
}

interface FaturamentoChartProps {
  annualLimit: number
  grossRevenueYear: number
  monthlyData?: MonthlyRevenue[]
}

const MONTH_NAMES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

export default function FaturamentoChart({
  annualLimit,
  grossRevenueYear,
  monthlyData,
}: FaturamentoChartProps) {
  const monthlyLimit = annualLimit / 12

  const chartData = MONTH_NAMES.map((month, idx) => {
    const dataObj = monthlyData?.[idx]
    const val = dataObj
      ? dataObj.revenue
      : idx < new Date().getMonth() + 1
      ? grossRevenueYear / (new Date().getMonth() + 1)
      : 0
    return {
      month,
      revenue: val,
      percentageOfMonthly: monthlyLimit > 0 ? (val / monthlyLimit) * 100 : 0,
    }
  })

  const maxVal = Math.max(monthlyLimit * 1.3, ...chartData.map((d) => d.revenue))

  return (
    <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <div className="flex items-center space-x-2">
            <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Demonstrativo de Receita Bruta Mensal
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Curva de execução comparada à cota mensal de referência (R${' '}
            {monthlyLimit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}/mês)
          </p>
        </div>

        <div className="flex items-center space-x-4 text-xs font-semibold shrink-0">
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
            <span className="text-slate-600 dark:text-slate-300">Receita Realizada</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-3.5 h-0.5 bg-rose-500 inline-block" />
            <span className="text-slate-600 dark:text-slate-300">
              Cota Mensal (R$ {monthlyLimit.toFixed(0)})
            </span>
          </div>
        </div>
      </div>

      <div className="relative pt-6 pb-2">
        <div
          className="absolute left-0 right-0 border-b border-dashed border-rose-500/70 z-10 flex justify-end pr-2"
          style={{ bottom: `${(monthlyLimit / maxVal) * 160 + 32}px` }}
        >
          <span className="text-[10px] font-mono font-bold uppercase text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950 px-2 py-0.5 rounded border border-rose-200 dark:border-rose-800">
            Cota R$ {monthlyLimit.toFixed(0)}
          </span>
        </div>

        <div className="h-44 flex items-end justify-between gap-1.5 sm:gap-3 px-2">
          {chartData.map((d) => {
            const barHeightPct = maxVal > 0 ? (d.revenue / maxVal) * 100 : 0
            const isExceeded = d.revenue > monthlyLimit

            return (
              <div
                key={d.month}
                className="flex-1 flex flex-col items-center group h-full justify-end relative"
              >
                <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-9 bg-slate-900 text-white text-[10px] font-mono font-bold py-1 px-2 rounded whitespace-nowrap z-20 pointer-events-none shadow-md">
                  {d.month}: R$ {d.revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </div>

                <div
                  className={`w-full max-w-[28px] rounded-t transition-all duration-300 ${
                    isExceeded
                      ? 'bg-rose-600'
                      : d.revenue > 0
                      ? 'bg-blue-600 group-hover:bg-blue-500'
                      : 'bg-slate-100 dark:bg-slate-800'
                  }`}
                  style={{ height: `${Math.max(4, barHeightPct)}%` }}
                />

                <span className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400 mt-2">
                  {d.month}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-center space-x-2">
        <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
        <span>
          Nota Técnica: O limite anual do SIMEI é apurado pelo regime de competência acumulado no exercício (LC 123/2006, Art. 18-A).
        </span>
      </div>
    </div>
  )
}
