import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useState } from "react";
import { AppState } from "react-native";

import { API_URL, authHeaders } from "@/lib/auth/client";
import type { TransactionListItem } from "@/lib/transactions/format";

export type RecentTransactions =
  | { state: "loading" }
  | { state: "error" }
  | { state: "ready"; transactions: TransactionListItem[] };

/**
 * The newest `limit` transactions from `GET /transactions`, loaded again whenever the screen
 * comes back into focus or the app comes back to the front, so payments Penny read in the
 * meantime show up and a failed load is retried.
 */
export function useRecentTransactions(limit = 10): RecentTransactions {
  const [result, setResult] = useState<RecentTransactions>({ state: "loading" });

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const load = () =>
        (async () => {
          const res = await fetch(`${API_URL}/transactions?limit=${limit}`, {
            headers: await authHeaders(),
          });
          if (!res.ok) throw new Error(`GET /transactions: ${res.status}`);
          const { data } = (await res.json()) as { data: TransactionListItem[] };
          if (!cancelled) setResult({ state: "ready", transactions: data });
        })().catch(() => {
          // Keep what's already shown; only say it failed when there is nothing to show.
          if (!cancelled) {
            setResult((prev) => (prev.state === "ready" ? prev : { state: "error" }));
          }
        });

      load();
      const subscription = AppState.addEventListener("change", (next) => {
        if (next === "active") load();
      });
      return () => {
        cancelled = true;
        subscription.remove();
      };
    }, [limit]),
  );

  return result;
}
