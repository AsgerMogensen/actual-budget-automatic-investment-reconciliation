import Finance from "./src/finance";

export default async function getPrices(
  symbols: string[],
  date: string,
  finance: Finance,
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

  const exchangeRates = new Map<string, number>([[finance.currency, 1]]);

  // Makes a list of all currencies that needs to be exhanged
  const foreignCurrencies = [
    ...new Set(quotes.map((quote) => quote.currency)),
  ].filter((currency) => !exchangeRates.has(currency));

  await Promise.all(
    foreignCurrencies.map(async (currency) => {
      const exchangeRate = await finance.getExchangeRate(currency, date);

      exchangeRates.set(...exchangeRate);
    }),
  );

  const prices = quotes.map((quote): [string, number] => {
    const exchangeRate = exchangeRates.get(quote.currency);

    if (exchangeRate === undefined) {
      // Should always be false
      throw new Error(`Missing exchange rate for ${quote.currency}`);
    }

    return [quote.symbol, quote.close * exchangeRate];
  });

  return new Map(prices);
}
