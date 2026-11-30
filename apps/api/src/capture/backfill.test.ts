import { beforeAll, describe, expect, test } from "bun:test";
import type { Db } from "../db.ts";
import { users } from "../schema.ts";
import { openTestDb } from "../test-db.ts";
import { createTransactionStore, type TransactionStore } from "../transactions.ts";
import { createVault } from "../vault.ts";
import { backfillTransactions } from "./backfill.ts";
import { createCaptureService, type CaptureInput } from "./capture.ts";
import type { Extraction, Extractor } from "./extract.ts";

const vault = createVault(Buffer.alloc(32, 7).toString("base64"));

const BANK = "Rs.611.00 debited from A/c XX1234 on 30-11-26. UPI Ref 777123456790";
const ZOMATO = "Rs.611.00 paid to Zomato via UPI. UPI Ref 777123456790";
const CAB = "Rs.186.00 paid to Uber India via UPI. UPI Ref 532198765102";
const BROKEN = "Rs.99.00 paid to Cafe via UPI. UPI Ref 100000000001";

const payment = (patch: Partial<Extraction>): Extraction => ({
  kind: "spent",
  amount: "611.00",
  currency: "INR",
  counterparty: null,
  category: null,
  accountLast4: "1234",
  reference: "777123456790",
  date: "2026-11-30",
  time: "10:00",
  confidence: 0.95,
  reason: "A UPI payment.",
  ...patch,
});

/** How the model read each message before Penny sorted payments: no categories at all. */
const BEFORE: Record<string, Extraction> = {
  [BANK]: payment({}),
  [ZOMATO]: payment({ counterparty: "Zomato" }),
  [CAB]: payment({ amount: "186.00", reference: "532198765102" }),
  [BROKEN]: payment({ amount: "99.00", reference: "100000000001", counterparty: "Cafe" }),
};

/** How it reads them now. */
const NOW: Record<string, Extraction> = {
  [BANK]: payment({}),
  [ZOMATO]: payment({ counterparty: "Zomato", category: "food" }),
  [CAB]: payment({
    amount: "186.00",
    reference: "532198765102",
    counterparty: "Uber",
    category: "travel",
  }),
};

let reads = BEFORE;
const asked: string[] = [];
const fakeExtract: Extractor = async ({ text }) => {
  asked.push(text);
  const read = reads[text];
  if (!read) throw new Error("the model failed");
  return read;
};

let db: Db;
let store: TransactionStore;
let userId: string;
const ids: Record<string, string> = {};

const alert = (
  text: string,
  sender: string,
  receivedAt = "2026-11-30T04:31:00.000Z",
): CaptureInput => ({
  source: "notification",
  sender,
  title: null,
  text,
  receivedAt,
});

beforeAll(async () => {
  db = await openTestDb();
  const [user] = await db
    .insert(users)
    .values({ name: "Asha", email: "asha@example.com" })
    .returning({ id: users.id });
  userId = user!.id;
  store = createTransactionStore(db, vault);
  const capture = createCaptureService(db, vault, store, fakeExtract);

  // Saved the old way: a bank alert, then the UPI app's alert merged into it.
  const bank = await capture.process(userId, alert(BANK, "com.hdfcbank.android.now"));
  await capture.process(userId, alert(ZOMATO, "net.one97.paytm", "2026-11-30T04:31:40.000Z"));
  ids.zomato = bank.outcome === "dropped" ? "" : bank.transaction!.id;
  // A cab ride saved without a payee, which the user has put under Bills themselves.
  const cab = await capture.process(userId, alert(CAB, "net.one97.paytm"));
  ids.cab = cab.outcome === "dropped" ? "" : cab.transaction!.id;
  await store.update(userId, ids.cab, { category: "bills" });
  // One whose message the model can't read this time.
  const broken = await capture.process(userId, alert(BROKEN, "in.org.npci.upiapp"));
  ids.broken = broken.outcome === "dropped" ? "" : broken.transaction!.id;
  // Typed in by the user, with no category: not Penny's to sort.
  ids.manual = (
    await store.create(userId, {
      amount: -5000,
      currency: "INR",
      occurredAt: "2026-11-29T10:00:00Z",
    })
  ).id;
}, 30_000);

describe("backfillTransactions", () => {
  test("reads stored messages again and fills in only what is missing", async () => {
    reads = NOW;
    asked.length = 0;
    const result = await backfillTransactions(db, vault, store, fakeExtract);

    expect(result).toEqual({ checked: 3, filled: 2, failed: 1 });
    // The bank alert names no payee or category, so the merged Zomato alert is read next.
    expect(await store.get(userId, ids.zomato!)).toMatchObject({
      merchant: "Zomato",
      category: "food",
    });
    // The missing payee is filled in; the category the user picked is kept.
    expect(await store.get(userId, ids.cab!)).toMatchObject({
      merchant: "Uber",
      category: "bills",
    });
    expect(await store.get(userId, ids.broken!)).toMatchObject({ category: null });
    expect(await store.get(userId, ids.manual!)).toMatchObject({ category: null });
    expect(asked.toSorted()).toEqual([BANK, BROKEN, CAB, ZOMATO].toSorted());
    // Oldest message first: the bank's alert is read before the one merged into it.
    expect(asked.indexOf(BANK)).toBeLessThan(asked.indexOf(ZOMATO));
  });

  test("leaves finished payments alone when run again", async () => {
    asked.length = 0;
    const result = await backfillTransactions(db, vault, store, fakeExtract);
    expect(result).toEqual({ checked: 1, filled: 0, failed: 1 });
    expect(asked).toEqual([BROKEN]);
  });
});
