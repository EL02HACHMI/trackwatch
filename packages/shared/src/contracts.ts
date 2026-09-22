import { z } from "zod";

export const valueTypeSchema = z.enum([
  "TEXT",
  "NUMBER",
  "PRICE",
  "DATE",
  "BOOLEAN",
  "PERCENTAGE",
  "RATING",
  "AVAILABILITY",
  "CUSTOM"
]);

export const conditionOperatorSchema = z.enum([
  "CHANGE",
  "EQUALS",
  "NOT_EQUALS",
  "GREATER_THAN",
  "LESS_THAN",
  "GREATER_OR_EQUAL",
  "LESS_OR_EQUAL",
  "CONTAINS",
  "NOT_CONTAINS",
  "AVAILABLE",
  "UNAVAILABLE",
  "DECREASES_BY_PERCENT",
  "INCREASES_BY_PERCENT"
]);

export const frequencySchema = z.enum([
  "FIFTEEN_MINUTES",
  "THIRTY_MINUTES",
  "ONE_HOUR",
  "SIX_HOURS",
  "TWELVE_HOURS",
  "ONE_DAY"
]);

export const trackerStatusSchema = z.enum([
  "ACTIVE",
  "PAUSED",
  "ERROR",
  "BLOCKED",
  "NOT_FOUND",
  "INVALID_SELECTOR",
  "TEMPORARY_FAILURE"
]);

export const extractionStrategySchema = z.object({
  kind: z.enum(["CSS", "AUTO"]),
  selector: z.string().min(1).max(500).optional(),
  attribute: z.string().min(1).max(80).optional(),
  label: z.string().min(1).max(120).optional()
});

export const createTrackerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  url: z.string().url().max(2048),
  valueType: valueTypeSchema,
  frequency: frequencySchema,
  conditionOperator: conditionOperatorSchema,
  conditionValue: z.string().max(500).optional(),
  extractionStrategy: extractionStrategySchema
});

export const analyzePageSchema = z.object({
  url: z.string().url().max(2048)
});

export type ValueType = z.infer<typeof valueTypeSchema>;
export type ConditionOperator = z.infer<typeof conditionOperatorSchema>;
export type Frequency = z.infer<typeof frequencySchema>;
export type TrackerStatus = z.infer<typeof trackerStatusSchema>;
export type ExtractionStrategy = z.infer<typeof extractionStrategySchema>;
export type CreateTrackerInput = z.infer<typeof createTrackerSchema>;
export type AnalyzePageInput = z.infer<typeof analyzePageSchema>;

export const frequencyToMs: Record<Frequency, number> = {
  FIFTEEN_MINUTES: 15 * 60 * 1000,
  THIRTY_MINUTES: 30 * 60 * 1000,
  ONE_HOUR: 60 * 60 * 1000,
  SIX_HOURS: 6 * 60 * 60 * 1000,
  TWELVE_HOURS: 12 * 60 * 60 * 1000,
  ONE_DAY: 24 * 60 * 60 * 1000
};

export const planLimits = {
  FREE: {
    trackers: 5,
    minFrequency: "ONE_DAY" as Frequency,
    historyDays: 7
  },
  PRO: {
    trackers: 100,
    minFrequency: "FIFTEEN_MINUTES" as Frequency,
    historyDays: 365
  },
  BUSINESS: {
    trackers: 500,
    minFrequency: "FIFTEEN_MINUTES" as Frequency,
    historyDays: null
  }
};
