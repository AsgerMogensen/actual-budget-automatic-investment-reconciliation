import Actual from "./actual";
import type { Account } from "./config";

export type ReconciliationPlan = {
  accountId: string;
  accountName?: string;
  date: string;
  target: number;
  balance: number;
  difference: number;
};

export default function createPlans(
  accounts: Account[],
  prices: Map<string, number>,
  balances: Map<string, number>,
  date: string,
): ReconciliationPlan[] {
  return accounts.flatMap((account) => {
    const id = account.id;
    const name = account.name;

    let totalInvestments = 0;
    let missingPrices: string[] = [];

    for (const investment of account.investments) {
      const price = prices.get(investment.symbol);

      if (price === undefined) {
        missingPrices.push(investment.symbol);
        continue;
      }

      totalInvestments = totalInvestments + price * investment.quantity;
    }

    if (missingPrices.length !== 0) {
      console.warn(
        `Could not calculate total investment value for ${account.name ?? account.id} due to missing price for ${missingPrices.join(", ")}`,
      );
      return [];
    }

    const target = Actual.amountToInteger(totalInvestments + account.cash);
    const balance = balances.get(id);

    if (balance === undefined) {
      console.warn(`Missing balance for ${account.name ?? account.id}`);
      return [];
    }

    const difference = target - balance;

    return [
      {
        accountId: id,
        accountName: name,
        date,
        target,
        balance,
        difference,
      },
    ];
  });
}
