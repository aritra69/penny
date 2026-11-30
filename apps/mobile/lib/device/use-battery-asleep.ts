import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useState } from "react";
import { AppState } from "react-native";

import { device } from "@/lib/device";
import { pennyDevice } from "@/lib/native/penny-device";

/**
 * Whether Android may put Penny to sleep (battery optimised), checked whenever the screen comes
 * into focus or the app comes back to the front. Samsung and other phones then unbind its
 * notification listener and freeze it, and payments are missed. Always false where there is no
 * such setting (iOS). `fix` asks Android to let Penny run unrestricted.
 */
export function useBatteryAsleep(): { asleep: boolean; fix: () => void } {
  const [asleep, setAsleep] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!pennyDevice) return;
      let cancelled = false;
      const check = () =>
        device
          .getPermissions()
          .then((permissions) => {
            if (!cancelled) setAsleep(permissions.battery === "optimised");
          })
          .catch(() => {});
      check();
      const subscription = AppState.addEventListener("change", (next) => {
        if (next === "active") check();
      });
      return () => {
        cancelled = true;
        subscription.remove();
      };
    }, []),
  );

  const fix = useCallback(() => {
    device
      .requestUnrestrictedBattery()
      .then((permissions) => setAsleep(permissions.battery === "optimised"))
      .catch(() => {});
  }, []);

  return { asleep: !!pennyDevice && asleep, fix };
}
