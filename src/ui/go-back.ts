import { useNavigation, useRouter } from "expo-router";

/** Leaves a finished page, but only if the person is still on it. They may have moved on while it was saving. */
export function useGoBack() {
  const router = useRouter();
  const nav = useNavigation();
  return () => { if (nav.isFocused() && router.canGoBack()) router.back(); };
}
