import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Svg, { Path } from "react-native-svg";
import makeCode from "qrcode-generator";
import { Btn, Field, Txt } from "./kit";
import { useLook } from "./theme";

export type Signed = { name: string; drawing: string };

/** Signing with a finger, with the name typed as well. The typed name is enough for someone who cannot draw. */
export function SignBox({ value, onChange, who = "Your full name", error }: { value: Signed; onChange: (v: Signed) => void; who?: string; error?: string | null }) {
  const { c } = useLook();
  const [w, setW] = useState(300);
  // Several points can arrive before the screen redraws, so the newest drawing is kept here too.
  const now = useRef(value);
  useEffect(() => { now.current = value; }, [value]);
  const add = (start: boolean, { x, y }: { x: number; y: number }) => {
    const at = `${x.toFixed(1)} ${y.toFixed(1)}`;
    if (now.current.drawing.length > 38_000) return;
    now.current = { ...now.current, drawing: now.current.drawing + (start ? `M${at}l0.1 0` : `L${at}`) };
    onChange(now.current);
  };
  // A phone's own swipes (going back, scrolling the page) win over a plain touch. This one starts after a single point, so the box keeps the finger.
  const draw = usePanGesture({ minDistance: 1, maxPointers: 1, disableReanimated: true, runOnJS: true, onBegin: (e) => add(true, e), onUpdate: (e) => add(false, e) });
  return (
    <View style={{ gap: 10 }}>
      <Field label={who} value={value.name} onChangeText={(name) => onChange({ ...value, name })} autoCapitalize="words" autoComplete="name" error={error} />
      <Txt kind="label">Sign with your finger</Txt>
      <GestureDetector gesture={draw} touchAction="none" userSelect="none">
        <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel="Signature box. If you cannot draw, your typed name is enough." style={{ height: 150, borderRadius: 18, borderWidth: 1.5, borderStyle: "dashed", borderColor: c.edge, backgroundColor: c.dark ? "#dfe9ee" : "#fff", overflow: "hidden" }}>
          <Svg width={w} height={150} pointerEvents="none"><Path d={value.drawing || "M0 0"} stroke="#00283f" strokeWidth={2.8} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
        </View>
      </GestureDetector>
      {value.drawing ? <Btn label="Clear and sign again" tone="link" onPress={() => onChange({ ...value, drawing: "" })} /> : null}
    </View>
  );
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
