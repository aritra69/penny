import { describe, expect, test } from "bun:test";
import { missingDetails } from "./fill.ts";

describe("missingDetails", () => {
  test("fills in a missing payee and category", () => {
    expect(
      missingDetails(
        { merchant: null, category: null },
        { counterparty: " Uber India ", category: "travel" },
      ),
    ).toEqual({ merchant: "Uber India", category: "travel" });
  });

  test("never replaces what is already set", () => {
    expect(
      missingDetails(
        { merchant: "Uber", category: "travel" },
        { counterparty: "Uber India", category: "shopping" },
      ),
    ).toEqual({});
  });

  test("adds nothing the reading doesn't know", () => {
    expect(
      missingDetails({ merchant: null, category: null }, { counterparty: "  ", category: null }),
    ).toEqual({});
  });
});
