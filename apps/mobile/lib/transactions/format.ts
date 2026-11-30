/**
 * How a transaction from `GET /transactions` reads in a list row. Plain logic, no React Native.
 */

/** The fields of a transaction (as `GET /transactions` returns it) a list row shows. */
export type TransactionListItem = {
  id: string;
  /** Minor units; negative = money out. */
  amount: number;
  currency: string;
  merchant: string | null;
  /** A category id the API assigns, e.g. "food"; null when Penny hasn't sorted it. */
  category: string | null;
  /** ISO 8601, UTC. */
  occurredAt: string;
  status: "confirmed" | "needs_review";
  source: string;
};

/** The API's category ids (`TRANSACTION_CATEGORIES` in apps/api) and the names Penny shows. */
export const CATEGORY_NAMES: Record<string, string> = {
  food: "Food & dining",
  groceries: "Groceries",
  travel: "Travel",
  shopping: "Shopping",
  fuel: "Fuel",
  bills: "Bills",
  transfers: "Transfers",
  other: "Other",
};

/** The categories a user can pick, in the order they're listed. */
export const CATEGORY_IDS = Object.keys(CATEGORY_NAMES);

/** The category's name, "Not sorted" when there is none, and the id itself if it's new to the app. */
export function categoryName(id: string | null): string {
  if (!id) return "Not sorted";
  return CATEGORY_NAMES[id] ?? id.charAt(0).toUpperCase() + id.slice(1);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "today", "yesterday", "28 Nov", or "28 Nov 2025" outside this year, in the phone's time zone. */
export function dayLabel(iso: string, now: Date = new Date()): string {
  const at = new Date(iso);
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(now) - day(at)) / 86_400_000);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  const date = `${at.getDate()} ${MONTHS[at.getMonth()]}`;
  return at.getFullYear() === now.getFullYear() ? date : `${date} ${at.getFullYear()}`;
}

/** A row's title: who was paid or who paid, or what kind of payment it was. */
export function transactionTitle(tx: Pick<TransactionListItem, "merchant" | "amount">): string {
  return tx.merchant?.trim() || (tx.amount < 0 ? "Payment" : "Money in");
}

/** A row's subline: "Food & dining · today", plus "needs a look" while it waits in Review. */
export function transactionSubtitle(tx: TransactionListItem, now: Date = new Date()): string {
  const parts = [categoryName(tx.category), dayLabel(tx.occurredAt, now)];
  if (tx.status === "needs_review") parts.push("needs a look");
  return parts.join(" · ");
}
