import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import makeCode from "qrcode-generator";
import { Field } from "./kit";

/** Signing by typing a full name. Forms that need more than this are signed on the website. */
export function SignBox({ value, onChange, who }: { value: string; onChange: (name: string) => void; who: string }) {
  return <Field label={who} hint="Typing the full name signs this." value={value} onChangeText={onChange} autoCapitalize="words" autoComplete="name" maxLength={120} />;
}

/** A pass code. Always dark on white so any scanner reads it, in dark mode too. */
export function Qr({ value, size = 220 }: { value: string; size?: number }) {
  const q = makeCode(0, "M");
  q.addData(value);
  q.make();
  const n = q.getModuleCount();
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return <View accessible accessibilityRole="image" accessibilityLabel="Pass code. Show it at check-in." style={{ backgroundColor: "#fff", padding: 14, borderRadius: 20 }}><Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`}><Path d={d} fill="#00283f" /></Svg></View>;
}
