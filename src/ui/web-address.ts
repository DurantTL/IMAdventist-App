import * as WebBrowser from "expo-web-browser";
import { say } from "@/data/app";

/** Opens a public web page, such as the privacy policy. */
export const useWebAddress = () => async (url: string) => {
  if (!url.startsWith("https://")) { say("That page is not set up yet."); return; }
  await WebBrowser.openBrowserAsync(url);
};
