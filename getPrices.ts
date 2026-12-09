import Finance from "./src/finance";

export default async function getPrices(
  symbols: string[],
  date: string,
  finance: Pick<Finance, "currency" | "getQuote" | "getExchangeRate">,
): Promise<Map<string, number>> {
  // Get quotes for all symbols
  const quoteResult = await Promise.allSettled(
    symbols.map((symbol) => finance.getQuote(symbol, date)),
  );

  const quotes = quoteResult.flatMap((result, index) => {
    if (result.status === "rejected") {
      console.warn(
        `Could not fetch quote for ${symbols[index]}`,
        result.reason,
      );
      return [];
    }

    return [result.value];
  });

  // Make a list of all currencies that needs to be exhanged and get them
  const foreignCurrencies = [
    ...new Set(quotes.map((quote) => quote.currency)),
  ].filter((currency) => currency !== finance.currency);

  const exchangeResult = await Promise.allSettled(
    foreignCurrencies.map((currency) =>
      finance.getExchangeRate(currency, date),
    ),
  );
  const exchangeRates: Map<string, number> = new Map(
    exchangeResult.flatMap((result, index) => {
      if (result.status === "rejected") {
        console.warn(
          `Could not fetch exchange rate for ${foreignCurrencies[index]}`,
        );
        return [];
      }

      return [result.value];
    }),
  );

  exchangeRates.set(finance.currency, 1);

  // Calculate prices in the base currency
  const prices: [string, number][] = quotes.flatMap((quote) => {
    const exchangeRate = exchangeRates.get(quote.currency);

    if (exchangeRate === undefined) {
      return [];
    }

    return [[quote.symbol, quote.close * exchangeRate]];
  });

  return new Map(prices);
}
