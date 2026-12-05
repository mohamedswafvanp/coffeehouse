export function rupeesToPaise(amount: number) {
  return Math.round(amount * 100);
}

export function paiseToRupees(amount: number) {
  return amount / 100;
}

export function calculateTotals(
  items: { pricePaise: number; qty: number }[],
  taxPercent = 0,
) {
  const subtotalPaise = items.reduce(
    (sum, item) => sum + Math.max(0, Math.round(item.pricePaise)) * Math.max(0, Math.round(item.qty)),
    0,
  );
  const taxPaise = taxPercent > 0 ? Math.round((subtotalPaise * taxPercent) / 100) : 0;
  return {
    subtotalPaise,
    taxPaise,
    totalPaise: subtotalPaise + taxPaise,
  };
}
