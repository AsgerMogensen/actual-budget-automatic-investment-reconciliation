import YahooFinance from "yahoo-finance2";
import type { ChartResultArrayQuote } from "yahoo-finance2/modules/chart";

export interface Quote {
  symbol: string;
  close: number;
  currency: string;
}

export interface ExchangeRate {
  currency: string;
  rate: number; // Foreign currency * rate = base currency
}

export default class Finance {
  #client;
  readonly currency: string;

  private constructor(currency: string) {
    this.#client = new YahooFinance();
    this.currency = currency;
  }

  static connect(currency: string): Finance {
    return new Finance(currency);
  }

  async getQuote(
    symbol: string,
    date: string,
    interval: number = 5,
  ): Promise<Quote> {
    const to = Temporal.PlainDate.from(date).add({ days: 1 });
    const from = to.subtract({ days: interval });

    const data = await this.#client.chart(symbol, {
      period1: from.toString(),
      period2: to.toString(),
      interval: "1d",
    });

    const close = data.quotes.findLast(
      (quote): quote is ChartResultArrayQuote & { close: number } =>
        quote.close != null,
    )?.close;

    if (close === undefined) {
      throw Error(
        `No closing price found for ${symbol} in the interval ${from.toString()} - ${to.toString()}`,
      );
    }

    return { symbol, close, currency: data.meta.currency };
  }

  async getExchangeRate(
    currency: string,
    date: string,
    interval: number = 5,
  ): Promise<ExchangeRate> {
    const to = Temporal.PlainDate.from(date).add({ days: 1 });
    const from = to.subtract({ days: interval });

    const data = await this.#client.chart(`${currency}${this.currency}=X`, {
      period1: from.toString(),
      period2: to.toString(),
      interval: "1d",
    });

    const close = data.quotes.findLast(
      (quote): quote is ChartResultArrayQuote & { close: number } =>
        quote.close != null,
    )?.close;

    if (close === undefined) {
      throw Error(
        `No closing price found for ${currency} in the interval ${from.toString()} - ${to.toString()}`,
      );
    }

    return { currency, rate: close };
  }
}
