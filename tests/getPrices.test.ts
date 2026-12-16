import { describe, expect, mock, test } from "bun:test";
import getPrices from "../src/getPrices";
import type Finance from "../src/finance";
import type { ExchangeRate, Quote } from "../src/finance";

const makeFinance = (
  overrides: Partial<
    Pick<Finance, "currency" | "getQuote" | "getExchangeRate">
  > = {},
): Pick<Finance, "currency" | "getQuote" | "getExchangeRate"> => ({
  currency: "EUR",
  getQuote: async (symbol) => {
    if (symbol === "SMBL.A") {
      return { symbol, close: 10, currency: "USD" };
    }

    return { symbol, close: 20, currency: "EUR" };
  },
  getExchangeRate: async (currency) => {
    return { currency, rate: 1.1 };
  },
  ...overrides,
});

describe("getPrices", async () => {
  test("returns map of prices", async () => {
    const finance = makeFinance();

    expect(
      getPrices(["SMBL.A", "SMBL.B"], "2025-01-01", finance),
    ).resolves.toEqual(
      new Map<string, number>([
        ["SMBL.A", 11],
        ["SMBL.B", 20],
      ]),
    );
  });

  test("doesn't return a symbol whose quote failed", async () => {
    const finance = makeFinance({
      getQuote: async (symbol) => {
        if (symbol === "SMBL.A") {
          throw new Error("Quote unavailable");
        }

        return { symbol, close: 20, currency: "EUR" };
      },
    });
    expect(
      getPrices(["SMBL.A", "SMBL.B"], "2025-01-01", finance),
    ).resolves.toEqual(new Map<string, number>([["SMBL.B", 20]]));
  });

  test("doesn't return a symbol whose exchange rate failed", async () => {
    const finance = makeFinance({
      getExchangeRate: async () => {
        throw new Error("Exchange rate unavailable");
      },
    });

    expect(
      getPrices(["SMBL.A", "SMBL.B"], "2025-01-01", finance),
    ).resolves.toEqual(new Map<string, number>([["SMBL.B", 20]]));
  });

  test("applies quote overrides", () => {
    const getQuote = mock(async (symbol) => {
      return { symbol, close: 10, currency: "USD" };
    });

    const finance = makeFinance({
      getQuote,
    });

    const overrides: Quote[] = [
      { symbol: "SMBL.B", close: 30, currency: "EUR" },
    ];

    expect(
      getPrices(["SMBL.A", "SMBL.B"], "2025-01-01", finance, {
        quoteOverrides: overrides,
      }),
    ).resolves.toEqual(
      new Map<string, number>([
        ["SMBL.A", 11],
        ["SMBL.B", 30],
      ]),
    );

    expect(getQuote).toHaveBeenCalledTimes(1);
    expect(getQuote).toHaveBeenCalledWith("SMBL.A", "2025-01-01");
  });

  test("applies exchange rate overrides", () => {
    const getExchangeRate = mock(async (currency) => {
      return { currency, rate: 1.1 };
    });

    const finance = makeFinance({
      getExchangeRate,
      // Needs a third currency to test that it only overrides one currency
      getQuote: async (symbol) => {
        if (symbol === "SMBL.A") {
          return { symbol, close: 10, currency: "USD" };
        } else if (symbol === "SMBL.B") {
          return { symbol, close: 20, currency: "EUR" };
        }

        return { symbol, close: 20, currency: "DKK" };
      },
    });

    const overrides: ExchangeRate[] = [{ currency: "DKK", rate: 0.2 }];

    expect(
      getPrices(["SMBL.A", "SMBL.B", "SMBL.C"], "2025-01-01", finance, {
        exchangeRateOverrides: overrides,
      }),
    ).resolves.toEqual(
      new Map<string, number>([
        ["SMBL.A", 11],
        ["SMBL.B", 20],
        ["SMBL.C", 4],
      ]),
    );

    expect(getExchangeRate).toHaveBeenCalledTimes(1);
    expect(getExchangeRate).toHaveBeenCalledWith("USD", "2025-01-01");
  });
});
