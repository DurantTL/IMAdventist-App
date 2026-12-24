import type { ReactNode } from "react";
import Svg, { Circle, Ellipse, G, Path } from "react-native-svg";
import { config } from "@/config";

/** Drawn faces for the made-up people in practice mode. No picture of a real person is used anywhere. */
type Face = { skin: string; hair: string; style: "short" | "long" | "bun" | "braids"; shirt: string; glasses?: boolean };
const faces: Record<string, Face> = {
  "Riley": { skin: "#f0c9a4", hair: "#8a4b22", style: "braids", shirt: "#e4572e" }, "Jordan": { skin: "#f0c9a4", hair: "#6b3a1c", style: "short", shirt: "#267357" },
  "Harper": { skin: "#f6d7bd", hair: "#d9a441", style: "long", shirt: "#3a7ca5" }, "Quinn": { skin: "#8d5a3b", hair: "#23170f", style: "short", shirt: "#f0b323" },
  "Nova": { skin: "#c98d62", hair: "#2b1a12", style: "bun", shirt: "#3a8c6c" }, "Avery": { skin: "#f3cfae", hair: "#33241a", style: "short", shirt: "#267357", glasses: true },
  "Rowan": { skin: "#e9bb93", hair: "#a8441f", style: "short", shirt: "#3a7ca5" }, "Emerson": { skin: "#6f4429", hair: "#17100b", style: "short", shirt: "#e4572e" },
  "Sky": { skin: "#dba878", hair: "#1d1512", style: "long", shirt: "#267357", glasses: true }, "Morgan": { skin: "#f0c9a4", hair: "#7a4320", style: "long", shirt: "#267357" },
  "Dana": { skin: "#c98d62", hair: "#2b1a12", style: "short", shirt: "#003b5c" }, "Taylor": { skin: "#8d5a3b", hair: "#23170f", style: "bun", shirt: "#267357" },
  "Alex": { skin: "#f3cfae", hair: "#8b8b8b", style: "short", shirt: "#3a7ca5", glasses: true }, "Noel": { skin: "#6f4429", hair: "#17100b", style: "long", shirt: "#3a7ca5" }, "Jo": { skin: "#dba878", hair: "#33241a", style: "braids", shirt: "#f0b323" },
};
const hair: Record<Face["style"], [string, string]> = {
  short: ["", "M-43 0C-52-66 52-66 43 0 38-22 22-31 2-29-18-31-37-22-43 0Z"],
  long: ["M-46-8C-54-70 54-70 46-8 50 24 52 44 48 58H-48C-52 44-50 24-46-8Z", "M-43-2C-50-64 50-64 43-2 34-20 16-34-8-32-24-28-38-18-43-2Z"],
  bun: ["M0-79a19 19 0 100 38 19 19 0 000-38Z", "M-43-2C-50-64 50-64 43-2 32-28 14-34 0-34S-32-28-43-2Z"],
  braids: ["M-46 0h16v60a8 9 0 0 1-16 0ZM30 0h16v60a8 9 0 0 1-16 0Z", "M-44 4C-52-66 52-66 44 4 38-20 18-34 0-36-18-34-38-20-44 4Z"],
};
export function portraits(name: string): ((size: number) => ReactNode) | null {
  const f = config.practice ? faces[name.trim().split(/\s+/)[0] ?? ""] : undefined;
  if (!f) return null;
  const Draw = (size: number) => (
    <Svg width={size} height={size} viewBox="-75 -85 150 150" accessible={false}>
      <Path fill={f.shirt} d="M-66 176C-68 86-52 56-16 50-8 60 8 60 16 50 52 56 68 86 66 176Z" />
      <Path fill={f.hair} d={hair[f.style][0]} /><Path fill={f.skin} d="M-13 30h26v26h-26z" />
      <G fill={f.skin}><Circle cx={-41} cy={6} r={8} /><Circle cx={41} cy={6} r={8} /><Path d="M-41-8C-41-52 41-52 41-8 41 26 22 46 0 46S-41 26-41-8Z" /></G>
      <G fill="#e4572e" opacity={0.22}><Circle cx={-25} cy={18} r={8} /><Circle cx={25} cy={18} r={8} /></G>
      <G fill="#2a1c14"><Ellipse cx={-16} cy={4} rx={4} ry={5} /><Ellipse cx={16} cy={4} rx={4} ry={5} /></G>
      <Path d="M-13 23q13 13 26 0" fill="none" stroke="#2a1c14" strokeWidth={3} strokeLinecap="round" />
      {f.glasses ? <G fill="none" stroke="#10222e" strokeWidth={3}><Circle cx={-16} cy={4} r={12} /><Circle cx={16} cy={4} r={12} /><Path d="M-4 4h8" /></G> : null}
      <Path fill={f.hair} d={hair[f.style][1]} />
    </Svg>
  );
  return Draw;
}
