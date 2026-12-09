import Finance from "./src/finance";

export default async function getPrices(
  symbols: string[],
  date: string,
  finance: Finance,
): Promise<Map<string, number>> {
  const quotes = await Promise.all(
    symbols.map(async (symbol) => await finance.getQuote(symbol, date)),
  );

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
