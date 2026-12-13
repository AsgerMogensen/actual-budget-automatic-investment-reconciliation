import { expect, test } from "bun:test";
import createPlans, { type ReconciliationPlan } from "../src/createPlans";
import type { Account } from "../src/config";

const accountA: Account = {
  id: "a",
  name: "account-1",
  investments: [
    { symbol: "SMBL.A", quantity: 10 },
    { symbol: "SMBL.B", quantity: 20 },
  ],
  cash: 0,
};
const accountB: Account = {
  id: "b",
  name: "account-2",
  investments: [{ symbol: "SMBL.A", quantity: 100 }],
  cash: 500,
};

const prices = new Map<string, number>([
  ["SMBL.A", 10],
  ["SMBL.B", 20],
]);

// Balances and plans are stored as integers
const balances = new Map<string, number>([
  ["a", 5000],
  ["b", 50000],
]);

const planA: ReconciliationPlan = {
  accountId: "a",
  accountName: "account-1",
  date: "2025-01-01",
  target: 50000,
  balance: 5000,
  difference: 45000,
};
const planB: ReconciliationPlan = {
  accountId: "b",
  accountName: "account-2",
  date: "2025-01-01",
  target: 150000,
  balance: 50000,
  difference: 100000,
};

test("creates plan", () => {
  expect(
    createPlans([accountA, accountB], prices, balances, "2025-01-01"),
  ).toEqual([planA, planB]);
});

test("doesn't return plan for account with missing symbol price", () => {
  const prices = new Map<string, number>([["SMBL.A", 10]]);

  expect(
    createPlans([accountA, accountB], prices, balances, "2025-01-01"),
  ).toEqual([planB]);
});

test("doesn't return plan for account with missing balance", () => {
  const balances = new Map<string, number>([["b", 50000]]);

  expect(
    createPlans([accountA, accountB], prices, balances, "2025-01-01"),
  ).toEqual([planB]);
});
