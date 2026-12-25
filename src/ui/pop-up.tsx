import { router } from "expo-router";
import { useEffect, type ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useLook } from "./theme";

let open = 0;

/** A page that opens over the others, such as sign-in. It measures its own edges, because on an iPhone or iPad it does not reach the clock. */
export function PopUp({ children }: { children: ReactNode }) {
  const { c } = useLook();
  useEffect(() => { open += 1; return () => { open -= 1; }; }, []);
  return <SafeAreaProvider style={{ backgroundColor: c.bg }}>{children}</SafeAreaProvider>;
}

/** Call before following a link from outside the app, so the page it asks for is not left hidden underneath. */
export function closePopUps() {
  if (open > 0 && router.canDismiss()) router.dismissAll();
}
