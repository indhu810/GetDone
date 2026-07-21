const CURRENCY_SYMBOL = "₹";

export function formatCurrency(amount) {
  if (amount == null || isNaN(Number(amount))) return `${CURRENCY_SYMBOL}0`;
  return `${CURRENCY_SYMBOL}${Number(amount).toLocaleString()}`;
}

export function formatCurrencyWithUnit(amount, unit) {
  const unitStr = unit ? ` / ${unit}` : "";
  return `${formatCurrency(amount)}${unitStr}`;
}

export { CURRENCY_SYMBOL };
