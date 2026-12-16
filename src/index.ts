import { ConfigSchema } from "./config";
import Finance, { type ExchangeRate, type Quote } from "./finance";
import Actual from "./actual";
import getPrices from "./getPrices";
import createPlans from "./createPlans";
import parseArguments from "./parseArguments";

const args = parseArguments();

const file = Bun.file(args.config);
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

const prices = await getPrices(symbols, args.date, finance, {
  quoteOverrides: args.quotes,
  exchangeRateOverrides: args.exchangeRates,
});

const actual = await Actual.connect(config.actual);

try {
  const balances = await actual.getBalances(accountIds, args.date);

  const plan = createPlans(config.accounts, prices, balances, args.date);

  plan.forEach((item) => {
    const { accountId, accountName, date, target, balance, difference } = item;

    console.info(
      `${date} ${accountName ?? accountId}: Target=${Actual.integerToAmount(target)}, Balance=${Actual.integerToAmount(balance)}, Difference=${Actual.integerToAmount(difference)}`,
    );
  });

  if (!args.dryRun) {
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
