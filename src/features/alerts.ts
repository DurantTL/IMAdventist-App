import Constants from "expo-constants";
import { router, type Href } from "expo-router";
import { Platform } from "react-native";
import { config } from "@/config";
import { call, explain, say } from "@/data/app";
import { groupOpen, linkOpen } from "@/data/areas";
import { keep } from "@/data/keep";
import { closePopUps } from "@/ui/pop-up";

/** Phone alerts. The system sends them to Apple or Google itself, and they never carry words or names. */
const able = Platform.OS === "ios" || Platform.OS === "android";
const load = () => import("expo-notifications");

export function listenForAlerts() {
  if (!able) return () => {};
  let stop = () => {};
  void load().then((N) => {
    N.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: true }) });
    const sub = N.addNotificationResponseReceivedListener((r) => {
      const link = r.notification.request.content.data?.link;
      // Only a page inside the app, never an outside address.
      if (typeof link === "string" && /^\/[a-z0-9/_-]*$/i.test(link) && linkOpen(link)) { closePopUps(); router.navigate(link as Href); }
    });
    stop = () => sub.remove();
  });
  return () => stop();
}

export async function alertsOn(): Promise<boolean> {
  if (!able) return false;
  return (await (await load()).getPermissionsAsync()).granted;
}

export async function turnOnAlerts(): Promise<boolean> {
  if (!able) { say("Alerts work in the iPhone and Android app."); return false; }
  try {
    const N = await load();
    if (Platform.OS === "android") await N.setNotificationChannelAsync("default", { name: "New messages and updates", importance: N.AndroidImportance.DEFAULT });
    if (!(await N.requestPermissionsAsync()).granted) { say("Alerts are off for this app. Turn them on in your phone’s settings."); return false; }
    if (config.practice || Constants.appOwnership === "expo") { say("Alerts are allowed. Practice mode does not send any."); return true; }
    const { data } = await N.getDevicePushTokenAsync();
    const device = { platform: Platform.OS as "ios" | "android", build: __DEV__ ? "test" as const : "store" as const, token: String(data) };
    await call("events", "saveDevice", { ...device, on: true });
    await keep.write("alert-device", device);
    // Camp sends its own alerts. Someone with no camp account is turned away, and that is fine.
    if (groupOpen("camp")) await call("camp", "saveDevice", { ...device, on: true }).catch(() => {});
    say("Alerts are on.");
    return true;
  } catch (e) { say(explain(e), true); return false; }
}
