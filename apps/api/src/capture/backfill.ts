import { and, asc, eq, inArray, isNull, ne, or } from "drizzle-orm";
import type { Db } from "../db.ts";
import { captures, transactions as transactionsTable } from "../schema.ts";
import type { TransactionStore } from "../transactions.ts";
import type { Vault } from "../vault.ts";
import type { Extractor } from "./extract.ts";
import { missingDetails } from "./fill.ts";

export type BackfillResult = {
  /** Captured transactions missing a payee or category. */
  checked: number;
  /** Of those, how many got something filled in. */
  filled: number;
  /** Messages that couldn't be read (the model failed); their transactions are left as they were. */
  failed: number;
};

/**
 * Fills in the payee and category of captured transactions saved without them (before Penny
 * sorted payments, or from a bank alert that didn't name the payee). Each one's stored messages
 * are read again, oldest first, until nothing is missing. Only gaps are filled: a value already
 * set is kept, and entries the user typed are left alone. Safe to run more than once.
 */
export async function backfillTransactions(
  db: Db,
  vault: Vault,
  transactions: TransactionStore,
  extract: Extractor,
  log: (line: string) => void = () => {},
): Promise<BackfillResult> {
  const missing = await db
    .select({ id: transactionsTable.id, userId: transactionsTable.userId })
    .from(transactionsTable)
    .where(
      and(
        ne(transactionsTable.source, "manual"),
        or(isNull(transactionsTable.merchant), isNull(transactionsTable.category)),
      ),
    )
    .orderBy(asc(transactionsTable.occurredAt));

  const result: BackfillResult = { checked: missing.length, filled: 0, failed: 0 };

  for (const { id, userId } of missing) {
    const messages = await db
      .select({ sender: captures.sender, message: captures.message })
      .from(captures)
      .where(
        and(
          eq(captures.userId, userId),
          eq(captures.transactionId, id),
          inArray(captures.kind, ["spent", "received"]),
        ),
      )
      .orderBy(asc(captures.receivedAt));

    let tx = await transactions.get(userId, id);
    let changed = false;
    for (const { sender, message } of messages) {
      if (!tx || (tx.merchant !== null && tx.category !== null)) break;
      let read;
      try {
        read = await extract({ sender, title: null, text: vault.open(userId, message) });
      } catch {
        result.failed += 1;
        continue;
      }
      if (read.kind !== "spent" && read.kind !== "received") continue;
      const fill = missingDetails(tx, read);
      if (Object.keys(fill).length === 0) continue;
      tx = await transactions.update(userId, id, fill);
      changed = true;
    }
    if (changed) {
      result.filled += 1;
      log(`${id}: ${tx?.merchant ?? "no payee"} · ${tx?.category ?? "no category"}`);
    }
  }

  return result;
}
