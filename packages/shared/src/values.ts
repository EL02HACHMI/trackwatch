import type { ConditionOperator, ValueType } from "./contracts.js";

export type NormalizedValue = {
  type: ValueType;
  rawValue: string;
  normalizedText: string;
  normalizedNumber: number | null;
  currency: string | null;
  booleanValue: boolean | null;
};

const currencySymbols: Record<string, string> = {
  "€": "EUR",
  "$": "USD",
  "£": "GBP"
};

export function normalizeText(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseLocaleNumber(value: string): number | null {
  const compact = normalizeText(value)
    .replace(/[^\d,.\-]/g, "")
    .replace(/(?!^)-/g, "");

  if (!compact || compact === "-") {
    return null;
  }

  const lastComma = compact.lastIndexOf(",");
  const lastDot = compact.lastIndexOf(".");
  const decimalSeparator = lastComma > lastDot ? "," : ".";
  const normalized = compact
    .replace(decimalSeparator === "," ? /\./g : /,/g, "")
    .replace(decimalSeparator, ".");

  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function detectCurrency(value: string): string | null {
  for (const [symbol, code] of Object.entries(currencySymbols)) {
    if (value.includes(symbol)) {
      return code;
    }
  }
  const match = value.match(/\b(EUR|USD|GBP|CAD|AUD|CHF|JPY)\b/i);
  return match?.[1]?.toUpperCase() ?? null;
}

export function parseBooleanLike(value: string): boolean | null {
  const text = normalizeText(value).toLowerCase();
  if (/(available|in stock|disponible|en stock|oui|true)/i.test(text)) {
    return true;
  }
  if (/(unavailable|out of stock|rupture|indisponible|non|false)/i.test(text)) {
    return false;
  }
  return null;
}

export function normalizeValue(rawValue: string, type: ValueType): NormalizedValue {
  const normalizedText = normalizeText(rawValue);
  const numericTypes: ValueType[] = ["NUMBER", "PRICE", "PERCENTAGE", "RATING"];
  const booleanTypes: ValueType[] = ["BOOLEAN", "AVAILABILITY"];

  return {
    type,
    rawValue,
    normalizedText,
    normalizedNumber: numericTypes.includes(type) ? parseLocaleNumber(rawValue) : null,
    currency: type === "PRICE" ? detectCurrency(rawValue) : null,
    booleanValue: booleanTypes.includes(type) ? parseBooleanLike(rawValue) : null
  };
}

export function valuesEquivalent(a: NormalizedValue, b: NormalizedValue): boolean {
  if (a.normalizedNumber !== null && b.normalizedNumber !== null) {
    return Math.abs(a.normalizedNumber - b.normalizedNumber) < 0.000001 && a.currency === b.currency;
  }
  if (a.booleanValue !== null && b.booleanValue !== null) {
    return a.booleanValue === b.booleanValue;
  }
  return a.normalizedText.localeCompare(b.normalizedText, undefined, { sensitivity: "accent" }) === 0;
}

export function evaluateCondition(options: {
  operator: ConditionOperator;
  previous: NormalizedValue | null;
  current: NormalizedValue;
  target?: string | null;
}): boolean {
  const { operator, previous, current, target } = options;
  const targetValue = target ? normalizeValue(target, current.type) : null;

  if (operator === "CHANGE") {
    return previous !== null && !valuesEquivalent(previous, current);
  }

  if (operator === "AVAILABLE") {
    return current.booleanValue === true;
  }

  if (operator === "UNAVAILABLE") {
    return current.booleanValue === false;
  }

  if (!targetValue) {
    return false;
  }

  switch (operator) {
    case "EQUALS":
      return valuesEquivalent(current, targetValue);
    case "NOT_EQUALS":
      return !valuesEquivalent(current, targetValue);
    case "CONTAINS":
      return current.normalizedText.toLowerCase().includes(targetValue.normalizedText.toLowerCase());
    case "NOT_CONTAINS":
      return !current.normalizedText.toLowerCase().includes(targetValue.normalizedText.toLowerCase());
    case "GREATER_THAN":
      return compareNumbers(current, targetValue, (a, b) => a > b);
    case "LESS_THAN":
      return compareNumbers(current, targetValue, (a, b) => a < b);
    case "GREATER_OR_EQUAL":
      return compareNumbers(current, targetValue, (a, b) => a >= b);
    case "LESS_OR_EQUAL":
      return compareNumbers(current, targetValue, (a, b) => a <= b);
    case "DECREASES_BY_PERCENT":
      return previous !== null && percentageDelta(previous, current) <= -Math.abs(targetValue.normalizedNumber ?? 0);
    case "INCREASES_BY_PERCENT":
      return previous !== null && percentageDelta(previous, current) >= Math.abs(targetValue.normalizedNumber ?? 0);
    default:
      return false;
  }
}

function compareNumbers(
  current: NormalizedValue,
  target: NormalizedValue,
  comparator: (current: number, target: number) => boolean
): boolean {
  if (current.normalizedNumber === null || target.normalizedNumber === null) {
    return false;
  }
  return comparator(current.normalizedNumber, target.normalizedNumber);
}

function percentageDelta(previous: NormalizedValue, current: NormalizedValue): number {
  if (previous.normalizedNumber === null || current.normalizedNumber === null || previous.normalizedNumber === 0) {
    return 0;
  }
  return ((current.normalizedNumber - previous.normalizedNumber) / previous.normalizedNumber) * 100;
}
