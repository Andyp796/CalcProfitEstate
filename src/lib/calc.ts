export type CalcInput = {
  price: number;
  monthly_rent_gross: number;
  vacancy_rate: number;
  annual_appreciation: number;
  maintenance_monthly: number;
  tax_annual: number;
  transaction_costs_pct: number;
  alt_rate: number;
  horizon_years: number;
};

export type CalcResult = {
  gross_rent_annual: number;
  vacancy_loss: number;
  net_operating_income: number;
  gross_yield: number;
  net_yield: number;
  payback_years: number | null;
  total_return: number;
  spread_vs_alternative: number;
  opportunity_cost: number;
  future_price: number;
  total_noi: number;
  transaction_costs: number;
  total_profit: number;
  horizon_roi: number;
  annualized_return_approx: number;
  alt_future: number;
  alt_profit: number;
  compare_total_profit: number;
};

export const DEFAULT_INPUT: CalcInput = {
  price: 8_000_000,
  monthly_rent_gross: 60_000,
  vacancy_rate: 8,
  annual_appreciation: 3,
  maintenance_monthly: 8_000,
  tax_annual: 12_000,
  transaction_costs_pct: 3,
  alt_rate: 15,
  horizon_years: 5
};

export function calculateMetrics(input: CalcInput): CalcResult {
  const grossRentAnnual = input.monthly_rent_gross * 12;
  const vacancyLoss = grossRentAnnual * (input.vacancy_rate / 100);
  const netOperatingIncome =
    grossRentAnnual -
    vacancyLoss -
    input.maintenance_monthly * 12 -
    input.tax_annual;
  const grossYield = grossRentAnnual / input.price;
  const netYield = netOperatingIncome / input.price;
  const paybackYears = netOperatingIncome > 0 ? input.price / netOperatingIncome : null;
  const totalReturn =
    (netOperatingIncome + input.price * (input.annual_appreciation / 100)) /
    input.price;
  const spread = netYield - input.alt_rate / 100;
  const opportunityCost = Math.max(
    0,
    input.price * (input.alt_rate / 100) - netOperatingIncome
  );

  const futurePrice =
    input.price * (1 + input.annual_appreciation / 100) ** input.horizon_years;
  const totalNoi = netOperatingIncome * input.horizon_years;
  const transactionCosts =
    input.price * (input.transaction_costs_pct / 100) +
    futurePrice * (input.transaction_costs_pct / 100);
  const totalProfit = totalNoi + (futurePrice - input.price) - transactionCosts;
  const horizonRoi = totalProfit / input.price;
  const annualizedReturnApprox = (1 + horizonRoi) ** (1 / input.horizon_years) - 1;
  const altFuture = input.price * (1 + input.alt_rate / 100) ** input.horizon_years;
  const altProfit = altFuture - input.price;
  const compareTotalProfit = totalProfit - altProfit;

  return {
    gross_rent_annual: grossRentAnnual,
    vacancy_loss: vacancyLoss,
    net_operating_income: netOperatingIncome,
    gross_yield: grossYield,
    net_yield: netYield,
    payback_years: paybackYears,
    total_return: totalReturn,
    spread_vs_alternative: spread,
    opportunity_cost: opportunityCost,
    future_price: futurePrice,
    total_noi: totalNoi,
    transaction_costs: transactionCosts,
    total_profit: totalProfit,
    horizon_roi: horizonRoi,
    annualized_return_approx: annualizedReturnApprox,
    alt_future: altFuture,
    alt_profit: altProfit,
    compare_total_profit: compareTotalProfit
  };
}
