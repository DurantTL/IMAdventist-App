import { Tabs } from "expo-router";
import { useLook, useLayout } from "@/ui/theme";
import { groupOpen, useAreas } from "@/data/areas";
import type { TabId } from "@/data/person";
import { Menu } from "@/ui/shell";

/** Every page group must be named here to open. The menu decides which ones a person sees,
 *  and a group this release has not opened can't be reached by a link either. */
const pages: TabId[] = ["index", "events", "community", "camp", "family", "club", "clubs", "classes", "office", "arrive", "care", "campers", "me"];

export default function TabsLayout() {
  const { c } = useLook();
  const { nav } = useLayout();
  const areas = useAreas();
  return (
    <Tabs backBehavior="history" screenOptions={{ headerShown: false, tabBarPosition: nav === "bar" ? "bottom" : "left", sceneStyle: { backgroundColor: c.bg }, tabBarHideOnKeyboard: true }}
      tabBar={({ state, emitter, navigateToTab }) => {
        const here = state.routes[state.index]!;
        return <Menu current={here.name} onPick={(t) => {
          const route = state.routes.find((r) => r.name === t.id);
          if (!route) return;
          // Tapping the button you are on goes back to its first page: its own stack listens for this.
          const e = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (route.key !== here.key && !e.defaultPrevented) navigateToTab(route.key);
        }} />;
      }}>
      {pages.map((name) => <Tabs.Protected key={name} guard={groupOpen(name, areas)}><Tabs.Screen name={name} /></Tabs.Protected>)}
    </Tabs>
  );
}
