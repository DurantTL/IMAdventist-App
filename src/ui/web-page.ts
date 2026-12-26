import * as WebBrowser from "expo-web-browser";
import { Alert, Platform } from "react-native";
import { config } from "@/config";
import { call, explain, queries, say } from "@/data/app";
import type { SystemName } from "@/sign-in/types";

/** Opens a page on a system's website, already signed in, with a link that works once. */
export function useWebPage(system: SystemName = "events") {
  return async (to: string) => {
    try {
      const { url } = await call(system, "webLink", { to });
      if (config.practice) {
        const text = "In the real app this opens the website, already signed in. Practice mode has no website.";
        if (Platform.OS === "web") say(text); else Alert.alert("Opens the website", text);
        return;
      }
      if (!url.startsWith("https://")) throw new Error("not https");
      // The person's own browser keeps the website's sign-in, and card payments stay on the website.
      await WebBrowser.openBrowserAsync(url);
      // They may have signed or paid there.
      void queries.invalidateQueries();
    } catch (e) { say(explain(e), true); }
  };
}
