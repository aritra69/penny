import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Amount, Button, ListRow, NoticeBar, SectionHeader, Text } from "@repo/design-system";
import { authClient } from "@/lib/auth/client";
import { useBatteryAsleep } from "@/lib/device/use-battery-asleep";
import { useOnboarding } from "@/lib/onboarding/store";
import { transactionSubtitle, transactionTitle } from "@/lib/transactions/format";
import { useRecentTransactions } from "@/lib/transactions/use-recent-transactions";
import { useAppNavigation } from "@/src/navigation/types";

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useAppNavigation();
  const { data: session } = authClient.useSession();
  const { state, reset } = useOnboarding();
  const [signingOut, setSigningOut] = useState(false);
  const recent = useRecentTransactions();
  const battery = useBatteryAsleep();

  async function signOut() {
    setSigningOut(true);
    // Clears the stored session; the root layout then shows sign-in.
    await authClient.signOut().finally(() => setSigningOut(false));
  }

  return (
    <View
      className="flex-1 gap-6 bg-background px-6"
      style={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}
    >
      <View className="gap-2">
        <Text variant="h3">Hi, {session?.user.name.split(" ")[0] ?? "there"}</Text>
        <Text variant="muted">Signed in as {session?.user.email}</Text>
      </View>
      {battery.asleep ? (
        // Full width under the header, outside the screen's side padding.
        <View className="-mx-6">
          <NoticeBar
            icon="bell"
            message="Battery saving can stop Penny reading payments. Allow it to run."
            onPress={battery.fix}
          />
        </View>
      ) : null}
      <ScrollView className="flex-1" contentContainerClassName="gap-2">
        <SectionHeader title="Recent" />
        {recent.state === "loading" ? <Text variant="caption">Loading payments</Text> : null}
        {recent.state === "error" ? (
          <Text variant="caption">Couldn't load payments. Penny will try again.</Text>
        ) : null}
        {recent.state === "ready" && recent.transactions.length === 0 ? (
          <Text variant="caption">
            Nothing yet. Payments Penny reads from your messages show up here.
          </Text>
        ) : null}
        {recent.state === "ready" && recent.transactions.length > 0 ? (
          <View>
            {recent.transactions.map((tx, i) => (
              <ListRow
                key={tx.id}
                title={transactionTitle(tx)}
                subtitle={transactionSubtitle(tx)}
                border={i === 0 ? "both" : "bottom"}
                onPress={() => navigation.navigate("transaction-category", { transaction: tx })}
                trailing={
                  <Amount
                    minor={tx.amount}
                    currency={tx.currency}
                    sign={tx.amount > 0 ? "always" : "auto"}
                    className="font-sans-bold"
                  />
                }
              />
            ))}
          </View>
        ) : null}
      </ScrollView>
      <View className="gap-3">
        {/* Until Home has its Settings, Your plan is reached from here. */}
        <Button variant="outline" size="lg" onPress={() => navigation.navigate("your-plan")}>
          <Text>Your plan</Text>
        </Button>
        {__DEV__ && state.plan === "subscription" && state.trialEndsAt ? (
          <Button
            variant="link"
            size="sm"
            className="self-center"
            onPress={() => navigation.navigate("trial-ending")}
          >
            <Text>Preview the free month ending</Text>
          </Button>
        ) : null}
        {__DEV__ ? (
          <Button
            variant="link"
            size="sm"
            className="self-center"
            onPress={() => navigation.navigate("design-system")}
          >
            <Text>Open the design system gallery</Text>
          </Button>
        ) : null}
        {__DEV__ ? (
          <Button variant="link" size="sm" className="self-center" onPress={reset}>
            <Text>Run setup again</Text>
          </Button>
        ) : null}
        <Button variant="outline" size="lg" disabled={signingOut} onPress={signOut}>
          <Text>Sign out</Text>
        </Button>
      </View>
    </View>
  );
}
