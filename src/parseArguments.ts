import { parseArgs } from "util";
import type { ExchangeRate, Quote } from "./finance";

interface Arguments {
  date: string;
  config: string;
  quotes: Quote[];
  exchangeRates: ExchangeRate[];
  dryRun: boolean;
}

export default function parseArguments(): Arguments {
  const { values, positionals } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      date: {
        type: "string",
        short: "d",
      },
      config: {
        type: "string",
        short: "c",
      },
      quote: {
        type: "string",
        multiple: true,
      },
      "exchange-rate": {
        type: "string",
        multiple: true,
      },
      "dry-run": {
        type: "boolean",
        default: false,
      },
    },
    strict: true,
    allowPositionals: true,
  });

  const date = positionals[0];

  if (date === undefined) {
    throw Error("Please provide a date");
  }

  const config = values.config ?? "./config.json";

  let quoteOverrides: Quote[] = [];
  if (values.quote !== undefined) {
    quoteOverrides = parseQuotes(values.quote);
  }

  let exchangeRateOverrides: ExchangeRate[] = [];
  if (values["exchange-rate"] !== undefined) {
    exchangeRateOverrides = parseExchangeRates(values["exchange-rate"]);
  }

  const dryRun = values["dry-run"];

  return {
    date,
    config,
    quotes: quoteOverrides,
    exchangeRates: exchangeRateOverrides,
    dryRun,
  };
}

function parseQuotes(quoteStrings: string[]): Quote[] {
  const quoteOverrides = quoteStrings.map((quoteString) => {
    const match = quoteString.match(
      /^(?<symbol>[^=]+)=(?<close>\d+(?:\.\d+)?)(?<currency>[A-Za-z]{3})$/,
    );

    if (
      match === null ||
      match.groups?.symbol === undefined ||
      match.groups?.close === undefined ||
      match.groups?.currency === undefined ||
      isNaN(parseFloat(match.groups?.close))
    ) {
      throw Error(
        `Invalid price format: ${quoteString}. Please use the format <symbol>=<price><currency> (e.g. AAPL=332.67USD)`,
      );
    }

    const override = {
      symbol: match.groups.symbol,
      close: parseFloat(match.groups.close),
      currency: match.groups.currency,
    };

    return override;
  });

  return quoteOverrides;
}

function parseExchangeRates(exchangeRateStrings: string[]): ExchangeRate[] {
  const exchangeRateOverrides = exchangeRateStrings.map(
    (exchangeRateString) => {
      const match = exchangeRateString.match(
        /^(?<currency>[A-Za-z]{3})=(?<rate>\d+(?:\.\d+)?)$/,
      );

      if (
        match === null ||
        match.groups?.currency === undefined ||
        match.groups?.rate === undefined ||
        isNaN(parseFloat(match.groups?.rate))
      ) {
        throw Error(
          `Invalid exchange rate format: ${exchangeRateString}. Please use the format <currency>=<rate> (e.g. EUR=1.0736)`,
        );
      }

      const override = {
        currency: match.groups.currency,
        rate: parseFloat(match.groups.rate),
      };

      return override;
    },
  );

  return exchangeRateOverrides;
}
