import { MAX_TEXT_LENGTH } from "../constants/index.ts";
import type { Transaction } from "../schema.ts";
import type { Extraction } from "./extract.ts";

/** Trims a value the model read and keeps it within the stored length; empty becomes null. */
export const clip = (value: string | null) =>
  value?.trim() ? value.trim().slice(0, MAX_TEXT_LENGTH) : null;

/**
 * What another reading of a payment can add to it: the payee and category, only where the saved
 * payment has none. A value already set is never replaced, since the user may have picked it.
 * Empty when there is nothing to fill.
 */
export function missingDetails(
  saved: Pick<Transaction, "merchant" | "category">,
  read: Pick<Extraction, "counterparty" | "category">,
): { merchant?: string; category?: string } {
  const fill: { merchant?: string; category?: string } = {};
  const merchant = clip(read.counterparty);
  if (saved.merchant === null && merchant) fill.merchant = merchant;
  if (saved.category === null && read.category) fill.category = read.category;
  return fill;
}
