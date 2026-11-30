import { describe, expect, it } from "vitest";

import {
  categoryName,
  dayLabel,
  transactionSubtitle,
  transactionTitle,
  type TransactionListItem,
} from "@/lib/transactions/format";

// Local times, so the tests hold in any time zone.
const now = new Date(2026, 10, 30, 10, 0);
const at = (...parts: [number, number, number, number?]) =>
  new Date(parts[0], parts[1], parts[2], parts[3] ?? 9).toISOString();

const tx = (patch: Partial<TransactionListItem>): TransactionListItem => ({
  id: "1",
  amount: -38600,
  currency: "INR",
  merchant: "Swiggy",
  category: "food",
  occurredAt: at(2026, 10, 30),
  status: "confirmed",
  source: "notification",
  ...patch,
});

describe("categoryName", () => {
  it("names the API's categories", () => {
    expect(categoryName("food")).toBe("Food & dining");
    expect(categoryName("transfers")).toBe("Transfers");
  });

  it("says when Penny hasn't sorted a payment", () => {
    expect(categoryName(null)).toBe("Not sorted");
  });

  it("still shows a category the app doesn't know yet", () => {
    expect(categoryName("health")).toBe("Health");
  });
});

describe("dayLabel", () => {
  it("says today and yesterday by calendar day, not by 24 hours", () => {
    expect(dayLabel(at(2026, 10, 30, 0), now)).toBe("today");
    expect(dayLabel(at(2026, 10, 29, 23), now)).toBe("yesterday");
  });

  it("gives the date for older days, with the year only outside this one", () => {
    expect(dayLabel(at(2026, 10, 28), now)).toBe("28 Nov");
    expect(dayLabel(at(2025, 11, 31), now)).toBe("31 Dec 2025");
  });
});

describe("transactionTitle", () => {
  it("falls back to the direction when no one was named", () => {
    expect(transactionTitle({ merchant: null, amount: -100 })).toBe("Payment");
    expect(transactionTitle({ merchant: "  ", amount: 100 })).toBe("Money in");
  });
});

describe("transactionSubtitle", () => {
  it("puts the category before the day", () => {
    expect(transactionSubtitle(tx({}), now)).toBe("Food & dining · today");
  });

  it("marks payments still waiting in Review", () => {
    expect(
      transactionSubtitle(
        tx({ category: null, status: "needs_review", occurredAt: at(2026, 10, 29) }),
        now,
      ),
    ).toBe("Not sorted · yesterday · needs a look");
  });
});
