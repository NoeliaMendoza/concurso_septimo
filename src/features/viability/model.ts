export interface ViabilityInput {
  investment: number
  rent: number
  fixedCosts: number
  averageSale: number
  variableCost: number
  dailyCustomers: number
  businessDays: number
}

export interface ViabilityResult {
  monthlySales: number
  monthlyResult: number
  breakEvenSales: number | null
  breakEvenDaily: number | null
  paybackMonths: number | null
}

export interface ViabilityScenario {
  input: ViabilityInput
  result: ViabilityResult
}

const cents = (amount: number) => Math.round(amount * 100)
export const dollars = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' })

export function calculateViability(input: ViabilityInput): ViabilityResult | null {
  const values = [input.investment, input.rent, input.fixedCosts, input.averageSale, input.variableCost, input.dailyCustomers]
  if (values.some((number) => !Number.isFinite(number) || number < 0 || number > 10_000_000) ||
    cents(input.averageSale) === 0 || !Number.isInteger(input.businessDays) ||
    input.businessDays < 1 || input.businessDays > 31) return null

  const sale = cents(input.averageSale)
  const margin = sale - cents(input.variableCost)
  const fixed = cents(input.rent) + cents(input.fixedCosts)
  const transactions = Math.round(input.dailyCustomers * 100) / 100 * input.businessDays
  const monthlySales = Math.round(transactions * sale)
  const monthlyNet = Math.round(transactions * margin - fixed)
  if (!Number.isSafeInteger(monthlySales) || !Number.isSafeInteger(monthlyNet)) return null
  const breakEvenSales = margin > 0 ? Math.ceil(fixed / margin) : null

  return {
    monthlySales: monthlySales / 100,
    monthlyResult: monthlyNet / 100,
    breakEvenSales,
    breakEvenDaily: breakEvenSales === null ? null : Math.ceil(breakEvenSales / input.businessDays),
    paybackMonths: monthlyNet > 0 ? cents(input.investment) / monthlyNet : null,
  }
}
