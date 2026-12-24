import { CameraView, useCameraPermissions } from "expo-camera";
import { useRef } from "react";
import { Linking, View } from "react-native";
import { Btn, Txt } from "@/ui/kit";

/** Reads one pass at a time and ignores the same code for a few seconds, so a held-up pass is not read twice. */
export function Scanner({ onCode }: { onCode: (code: string) => Promise<boolean> }) {
  const [permission, ask] = useCameraPermissions();
  const last = useRef({ code: "", at: 0, busy: false });
  if (!permission) return null;
  if (!permission.granted) return <View style={{ gap: 12 }}><Txt>The camera is used only to read passes. Nothing is recorded.</Txt><Btn tone="gold" label={permission.canAskAgain ? "Use the camera" : "Open phone settings"} onPress={() => (permission.canAskAgain ? ask() : Linking.openSettings())} /></View>;
  return (
    <View style={{ borderRadius: 24, overflow: "hidden", aspectRatio: 1, width: "100%", maxWidth: 420, alignSelf: "center" }}>
      <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={({ data }) => {
        const l = last.current;
        if (l.busy || (l.code === data && Date.now() - l.at < 4000)) return;
        last.current = { code: data, at: Date.now(), busy: true };
        void onCode(data).finally(() => { last.current = { code: data, at: Date.now(), busy: false }; });
      }} />
    </View>
  );
}
