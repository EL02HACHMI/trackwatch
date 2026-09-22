import { describe, expect, it } from "vitest";
import { evaluateCondition, normalizeValue, valuesEquivalent } from "../src/index.js";

describe("value normalization", () => {
  it("normalizes European and US prices", () => {
    expect(normalizeValue("1 299,99 €", "PRICE").normalizedNumber).toBe(1299.99);
    expect(normalizeValue("$1,299.99", "PRICE").normalizedNumber).toBe(1299.99);
  });

  it("treats equivalent prices as unchanged", () => {
    const a = normalizeValue("899 €", "PRICE");
    const b = normalizeValue("899,00 €", "PRICE");
    expect(valuesEquivalent(a, b)).toBe(true);
  });

  it("evaluates less-than price conditions", () => {
    expect(
      evaluateCondition({
        operator: "LESS_THAN",
        previous: normalizeValue("899 €", "PRICE"),
        current: normalizeValue("799 €", "PRICE"),
        target: "800 €"
      })
    ).toBe(true);
  });
});
