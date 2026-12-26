// One weight at a time: the package's main file would put all eighteen in the app.
import { NotoSans_400Regular } from "@expo-google-fonts/noto-sans/400Regular";
import { NotoSans_600SemiBold } from "@expo-google-fonts/noto-sans/600SemiBold";
import { NotoSans_700Bold } from "@expo-google-fonts/noto-sans/700Bold";
import { NotoSans_800ExtraBold } from "@expo-google-fonts/noto-sans/800ExtraBold";
import { useFonts } from "expo-font";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { Stack, ThemeProvider, DefaultTheme, DarkTheme } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import { useColorScheme, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { config } from "@/config";
import { maySave, persister, queries, start } from "@/data/app";
import { loadPrefs, usePrefs } from "@/data/prefs";
import { listenForAlerts } from "@/features/alerts";
import { Toaster } from "@/ui/shell";
import { Look, palettes, textScale } from "@/ui/theme";

void SplashScreen.preventAutoHideAsync();
export const unstable_settings = { anchor: "(tabs)" };

export default function Root() {
  const [fonts, fontError] = useFonts({ NotoSans_400Regular, NotoSans_600SemiBold, NotoSans_700Bold, NotoSans_800ExtraBold });
  const [ready, setReady] = useState(false);
  const device = useColorScheme();
  const prefs = usePrefs();
  useEffect(() => { void Promise.all([start(), loadPrefs()]).finally(() => setReady(true)); return listenForAlerts(); }, []);
  const up = ready && (fonts || !!fontError);
  useEffect(() => { if (up) void SplashScreen.hideAsync(); }, [up]);
  const dark = prefs.theme === "dark" || (prefs.theme === "auto" && device === "dark");
  const c = dark ? palettes.dark : palettes.light;
  const look = useMemo(() => ({ c, scale: textScale[prefs.text] }), [c, prefs.text]);
  if (!up) return <View style={{ flex: 1, backgroundColor: "#003b5c" }} />;
  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <GestureHandlerRootView><SafeAreaProvider>
      <PersistQueryClientProvider client={queries} persistOptions={{ persister, maxAge: 7 * 86_400_000, buster: `${config.practice ? "practice" : "live"}-${config.version}`, dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === "success" && maySave(q.queryKey), shouldDehydrateMutation: () => false } }}>
        <Look.Provider value={look}>
          <ThemeProvider value={{ ...base, colors: { ...base.colors, background: c.bg, card: c.card, text: c.text, primary: c.green, border: c.line } }}>
            <StatusBar style="light" />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="sign-in" options={{ presentation: "modal" }} />
              <Stack.Screen name="notices" options={{ presentation: "modal" }} />
              <Stack.Screen name="waiting" options={{ presentation: "modal" }} />
            </Stack>
            <Toaster />
          </ThemeProvider>
        </Look.Provider>
      </PersistQueryClientProvider>
    </SafeAreaProvider></GestureHandlerRootView>
  );
}
