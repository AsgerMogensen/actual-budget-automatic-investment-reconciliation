import { parseArgs } from "util";
import { ConfigSchema } from "./config";
import Finance, { type Quote } from "./finance";
import Actual from "./actual";
import getPrices from "./getPrices";
import createPlans from "./createPlans";

const { values } = parseArgs({
  args: Bun.argv,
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
    "dry-run": {
      type: "boolean",
      default: false,
    },
  },
  strict: true,
  allowPositionals: true,
});

const date = values.date;
const dryRun = values["dry-run"];

if (date === undefined) {
  throw Error("Please provide a date argument");
}

let quoteOverrides: Quote[] = [];
if (values.quote !== undefined) {
  quoteOverrides = values.quote.map((quoteString) => {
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
}

const file = Bun.file(values.config ?? "./config.json");
const json = await file.json();

const config = ConfigSchema.parse(json);

const symbols = [
  ...new Set(
    config.accounts.flatMap((account) =>
      account.investments.map((investment) => investment.symbol),
    ),
  ),
];

const accountIds = [...new Set(config.accounts.map((account) => account.id))];

const finance = Finance.connect(config.baseCurrency);

const prices = await getPrices(symbols, date, finance, quoteOverrides);

const actual = await Actual.connect(config.actual);

try {
  const balances = await actual.getBalances(accountIds, date);

  const plan = createPlans(config.accounts, prices, balances, date);

  plan.forEach((item) => {
    const { accountId, accountName, date, target, balance, difference } = item;

    console.info(
      `${date} ${accountName ?? accountId}: Target=${Actual.integerToAmount(target)}, Balance=${Actual.integerToAmount(balance)}, Difference=${Actual.integerToAmount(difference)}`,
    );
  });

  if (!dryRun) {
    await Promise.all(
      plan.map((item) =>
        actual.addTransaction(item.accountId, item.date, item.difference),
      ),
    );
  } else {
    console.info("Dry run: No transactions will be added.");
  }
} finally {
  await actual.disconnect();
}
