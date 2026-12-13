import { parseArgs } from "util";
import { ConfigSchema } from "./config";
import Finance from "./finance";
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

const prices = await getPrices(symbols, date, finance);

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
