import { API_URL, authHeaders } from "@/lib/auth/client";
import type { TransactionListItem } from "@/lib/transactions/format";

/** Sets a transaction's category (an id from `CATEGORY_IDS`) and returns the saved transaction. */
export async function setTransactionCategory(
  id: string,
  category: string,
): Promise<TransactionListItem> {
  const res = await fetch(`${API_URL}/transactions/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { ...(await authHeaders()), "Content-Type": "application/json" },
    body: JSON.stringify({ category }),
  });
  if (!res.ok) throw new Error(`PATCH /transactions/${id}: ${res.status}`);
  return (await res.json()) as TransactionListItem;
}
