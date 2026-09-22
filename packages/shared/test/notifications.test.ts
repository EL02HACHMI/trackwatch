import { describe, expect, it } from "vitest";
import {
  buildTrackerChangedMessage,
  inferChangeType,
  isValidE164PhoneNumber,
  maskPhoneNumber,
  notificationIdempotencyKey,
  normalizedEventValue
} from "../src/notifications.js";
import { normalizeValue } from "../src/values.js";

describe("notification helpers", () => {
  it("detects a price decrease and formats the user message", () => {
    const previous = normalizeValue("899 €", "PRICE");
    const current = normalizeValue("799 €", "PRICE");
    const event = {
      id: "evt_123",
      type: "tracker.changed" as const,
      trackerId: "trk_123",
      userId: "usr_123",
      url: "https://example.com/product",
      targetName: "Prix",
      targetType: "PRICE" as const,
      previousValue: "899 €",
      currentValue: "799 €",
      normalizedPreviousValue: normalizedEventValue(previous),
      normalizedCurrentValue: normalizedEventValue(current),
      detectedAt: "2026-09-23T12:34:00.000Z",
      changeType: inferChangeType(previous, current)
    };

    const message = buildTrackerChangedMessage({
      event,
      trackerName: "iPhone 17 Pro",
      appUrl: "https://trackwatch.example",
      previous,
      current
    });

    expect(event.changeType).toBe("DECREASE");
    expect(message.title).toBe("TrackWatch — Le prix a baissé");
    expect(message.emailText).toContain("899 €");
    expect(message.emailText).toContain("799 €");
    expect(message.emailText).toContain("↓ -100 EUR");
    expect(message.smsText).toContain("Prix : 899 € → 799 €");
  });

  it("detects stock availability changes", () => {
    const previous = normalizeValue("Rupture de stock", "AVAILABILITY");
    const current = normalizeValue("Disponible", "AVAILABILITY");

    expect(inferChangeType(previous, current)).toBe("AVAILABLE");
  });

  it("builds stable idempotency keys by event and channel", () => {
    expect(notificationIdempotencyKey("evt_123", "EMAIL")).toBe("evt_123:EMAIL");
    expect(notificationIdempotencyKey("evt_123", "SMS")).toBe("evt_123:SMS");
  });

  it("validates and masks international phone numbers", () => {
    expect(isValidE164PhoneNumber("+33612345678")).toBe(true);
    expect(isValidE164PhoneNumber("0612345678")).toBe(false);
    expect(isValidE164PhoneNumber("+330")).toBe(false);
    expect(maskPhoneNumber("+33612345678")).toBe("+33******5678");
  });
});
