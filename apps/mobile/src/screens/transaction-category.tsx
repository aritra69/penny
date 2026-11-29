import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { formatMoney, ScreenHeader, SelectRow, Text } from "@repo/design-system";
import { setTransactionCategory } from "@/lib/transactions/api";
import { CATEGORY_IDS, categoryName, dayLabel, transactionTitle } from "@/lib/transactions/format";
import type { RootStackParamList } from "@/src/navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "transaction-category">;

/** Picks a transaction's category. Saves on tap and goes back; Home then shows the new one. */
export default function TransactionCategoryScreen({ navigation, route }: Props) {
  const { transaction } = route.params;
  const insets = useSafeAreaInsets();
  const [category, setCategory] = useState(transaction.category);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function pick(id: string) {
    if (saving) return;
    if (id === transaction.category) return navigation.goBack();
    const before = category;
    setCategory(id);
    setSaving(true);
    setFailed(false);
    try {
      await setTransactionCategory(transaction.id, id);
      navigation.goBack();
    } catch {
      setCategory(before);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <View
      className="flex-1 bg-background px-gutter"
      style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }}
    >
      <ScreenHeader
        leading="back"
        onLeadingPress={() => navigation.goBack()}
        title="Category"
        subtitle={`${transactionTitle(transaction)} · ${formatMoney(
          transaction.amount,
          transaction.currency,
        )} · ${dayLabel(transaction.occurredAt)}`}
      />
      <ScrollView className="flex-1" contentContainerClassName="pt-4">
        <View role="group" aria-label="Category">
          {CATEGORY_IDS.map((id) => (
            <SelectRow
              key={id}
              title={categoryName(id)}
              selected={category === id}
              onSelectedChange={() => pick(id)}
            />
          ))}
        </View>
        {failed ? (
          <Text variant="caption" className="pt-4">
            Couldn't save the category. Check your connection and try again.
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}
