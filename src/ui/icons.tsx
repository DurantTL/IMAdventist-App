import Svg, { Path } from "react-native-svg";

const paths = {
  home: "M3 11l9-8 9 8M5 9v11h14V9", events: "M5 6h14v14H5zM5 10h14M9 4v4M15 4v4", pass: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  chat: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z", club: "M12 3l8 3v6c0 4.6-3.4 7.8-8 9-4.6-1.2-8-4.4-8-9V6z",
  family: "M8 11a3 3 0 100-6 3 3 0 000 6zM17 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM2 20c0-3 3-5 6-5s6 2 6 5M15 15c3 0 6 1.5 6 4",
  camp: "M4 20L12 5l8 15zM12 20v-6", check: "M4 12l5 5L20 6", med: "M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z",
  photo: "M4 7h4l2-2h4l2 2h4v12H4zM12 16a3.5 3.5 0 100-7 3.5 3.5 0 000 7z", doc: "M7 3h8l4 4v14H7zM10 12h6M10 16h6", more: "M5 12h.01M12 12h.01M19 12h.01",
  bell: "M6 16V11a6 6 0 1112 0v5l2 2H4zM10 21h4", back: "M15 5l-7 7 7 7", star: "M12 4l2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8z",
  music: "M9 18V5l11-2v12M9 18a3 3 0 11-3-3 3 3 0 013 3zM20 15a3 3 0 11-3-3 3 3 0 013 3z", users: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M18 8v6M15 11h6",
  box: "M4 8h16v12H4zM8 8V5h8v3", mail: "M3 6h18v12H3zM3 7l9 7 9-7", globe: "M3 12a9 9 0 1018 0 9 9 0 10-18 0M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  key: "M7 15a4 4 0 100-8 4 4 0 000 8zM11 11h10v4M17 11v3", cash: "M3 7h18v10H3zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z", find: "M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5",
  shield: "M12 3l8 3v6c0 4.6-3.4 7.8-8 9-4.6-1.2-8-4.4-8-9V6zM8 12l3 3 5-6", next: "M9 5l7 7-7 7", close: "M6 6l12 12M18 6L6 18", plus: "M12 5v14M5 12h14", minus: "M5 12h14",
  pin: "M12 21c4-5 7-8.5 7-12a7 7 0 10-14 0c0 3.5 3 7 7 12zM12 11.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z", clock: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 3", send: "M4 12l16-8-6 16-3-7z",
  person: "M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6",
  gear: "M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM9 19.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z", alert: "M12 4l9 16H3zM12 10v4M12 17h.01", heart: "M12 20s-8-5-8-11a4.5 4.5 0 018-2.700A4.5 4.5 0 0120 9c0 6-8 11-8 11z",
  phone: "M6 3h4l2 5-2.5 1.5a11 11 0 005 5L16 12l5 2v4a3 3 0 01-3 3C10 20 4 14 3 6a3 3 0 013-3z", scan: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16", web: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
};
export type IconName = keyof typeof paths;
export const isIcon = (n: string): n is IconName => n in paths;

export function Icon({ name, size = 24, color }: { name: string; size?: number; color: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessible={false} aria-hidden><Path d={paths[isIcon(name) ? name : "doc"]} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}
