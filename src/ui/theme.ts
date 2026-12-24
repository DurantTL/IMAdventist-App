import { createContext, useContext } from "react";
import { Platform, useWindowDimensions } from "react-native";

/** The standard look: navy, pine green and gold, soft cards, big rounded pictures. */
const light = {
  dark: false,
  bg: "#eef3f5", card: "#ffffff", sunk: "#f4f7f8", line: "#e1e9ec", edge: "#b9c9d1", press: "#e8eef1",
  text: "#243640", soft: "#4c626d", title: "#003b5c",
  bar: "#003b5c", onBar: "#ffffff",
  green: "#267357", onGreen: "#ffffff", greenSoft: "#dcefe6", greenText: "#0f4a31",
  gold: "#f0b323", onGold: "#00283f", goldSoft: "#fff0c9", goldText: "#6b4a00",
  red: "#a4262c", redSoft: "#fbe3e1", redText: "#8a1c1c",
  shadow: "0px 3px 14px rgba(0,36,58,0.08)",
};
export type Colors = typeof light;
const dark: Colors = {
  dark: true,
  bg: "#0c1a22", card: "#142833", sunk: "#1b323e", line: "#26404d", edge: "#486575", press: "#1f3945",
  text: "#e4edf1", soft: "#a9bdc7", title: "#d5ebf7",
  bar: "#07243a", onBar: "#ffffff",
  green: "#26785a", onGreen: "#ffffff", greenSoft: "#17402f", greenText: "#b5e6cf",
  gold: "#f0b323", onGold: "#00283f", goldSoft: "#463610", goldText: "#ffdc8a",
  red: "#ef8d8a", redSoft: "#4a2022", redText: "#ffc9c5",
  shadow: "0px 3px 14px rgba(0,0,0,0.3)",
};
export const palettes = { light, dark };

export type TextSize = "normal" | "large" | "largest";
export const textScale: Record<TextSize, number> = { normal: 1, large: 1.15, largest: 1.3 };
export const Look = createContext<{ c: Colors; scale: number }>({ c: light, scale: 1 });
export const useLook = () => useContext(Look);

export const font = { regular: "NotoSans_400Regular", semi: "NotoSans_600SemiBold", bold: "NotoSans_700Bold", heavy: "NotoSans_800ExtraBold" };

export type Nav = "bar" | "rail" | "side";
export const RAIL = 92;
export const SIDE = 232;

/**
 * Everything that changes with the size of the window. It follows the window and not the device, so split
 * screen on a tablet, an unfolded phone and a phone on its side all get the layout that fits.
 */
export function layoutFor(width: number, height: number) {
  const nav: Nav = width >= 1100 && height >= 500 ? "side" : width >= 600 ? "rail" : "bar";
  const content = width - (nav === "side" ? SIDE : nav === "rail" ? RAIL : 0);
  return {
    width, height, nav, content,
    /** Two columns of cards. */
    wide: content >= 720,
    /** Room for a list with its detail beside it. */
    split: content >= 760,
    /** A phone on its side: keep pictures short so there is room to read. */
    short: height < 480,
    gutter: content >= 720 ? 24 : 14,
    maxWidth: 1180,
  };
}
export function useLayout() {
  const { width, height } = useWindowDimensions();
  return layoutFor(width, height);
}
export const isWeb = Platform.OS === "web";
