import { describe, expect, it } from "vitest";
import { calculateTotals, paiseToRupees, rupeesToPaise } from "@/lib/money";

describe("order total calculation", () => {
  it("adds snapshot prices multiplied by quantity", () => {
    const totals = calculateTotals([
      { pricePaise: 2000, qty: 2 },
      { pricePaise: 9500, qty: 1 },
    ]);
    expect(totals).toEqual({ subtotalPaise: 13500, taxPaise: 0, totalPaise: 13500 });
  });

  it("rounds tax to the nearest paisa", () => {
    const totals = calculateTotals([{ pricePaise: 10050, qty: 3 }], 5);
    expect(totals.subtotalPaise).toBe(30150);
    expect(totals.taxPaise).toBe(1508);
    expect(totals.totalPaise).toBe(31658);
  });

  it("converts rupees and paise both ways", () => {
    expect(rupeesToPaise(199)).toBe(19900);
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(paiseToRupees(19900)).toBe(199);
  });
});
