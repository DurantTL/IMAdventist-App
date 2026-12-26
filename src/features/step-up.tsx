import { useEffect, useState, type ReactNode } from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import { driverFor, finishStep, useMayShow, useSession } from "@/data/session";
import type { SystemName } from "@/sign-in/types";
import { explain, say } from "@/data/app";
import { Btn, Card, Field, IconDot, Txt } from "@/ui/kit";
import { Covered, Screen } from "@/ui/shell";

/**
 * Rosters and health information ask who is holding the phone. The system checks again for itself.
 * Camp pages open right away and ask only once camp says it needs the step.
 * When the second step runs out, the page is covered and not closed, so a half-finished form is still there after.
 */
export function StepUp({ children, why, back, system = "events" }: { children: ReactNode; why: string; back?: boolean; system?: SystemName }) {
  const session = useSession();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const ok = useMayShow(system);
  // Who has opened this page. Someone else signing in starts it fresh.
  const [opened, setOpened] = useState<string | null>(null);
  if (ok && session && opened !== session.personId) setOpened(session.personId);
  useEffect(() => { if (!ok) Keyboard.dismiss(); }, [ok]);
  if (!session) return null;
  const driver = driverFor(session.way);
  const go = async () => {
    setBusy(true);
    try { const next = await driver.stepUp(session, code.trim()); if (next) await finishStep(session, next); } catch (e) { say(explain(e), true); }
    setBusy(false);
  };
  const confirm = (
    <Screen back={back} title="Confirm it’s you" detail={why}>
      <Card style={{ alignItems: "center", paddingVertical: 28, maxWidth: 560, width: "100%", alignSelf: "center" }}>
        <IconDot name="key" size={72} />
        <Txt center>{driver.stepUpKind === "code" ? "Enter the code from your authenticator app." : session.way === "practice" ? "The real app asks for a passkey, fingerprint, face or authenticator code here." : "This opens the sign-in page for your second step."}</Txt>
        {driver.stepUpKind === "code" ? <Field label="6-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={8} style={{ minWidth: 200, textAlign: "center" }} /> : null}
        <View style={{ alignItems: "center" }}><Btn label="Confirm it’s me" tone="gold" onPress={go} busy={busy} /></View>
      </Card>
    </Screen>
  );
  return (
    <View style={{ flex: 1 }}>
      {ok || opened === session.personId ? (
        // Kept in place at full size: parts that measure themselves would empty if this were taken off the page.
        <View key={session.personId} style={{ flex: 1, opacity: ok ? 1 : 0 }} pointerEvents={ok ? "auto" : "none"} aria-hidden={!ok} accessibilityElementsHidden={!ok} importantForAccessibility={ok ? "auto" : "no-hide-descendants"}>
          <Covered.Provider value={!ok}>{children}</Covered.Provider>
        </View>
      ) : null}
      {ok ? null : <View style={StyleSheet.absoluteFill}>{confirm}</View>}
    </View>
  );
}
