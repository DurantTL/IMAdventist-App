import { useState, type ReactNode } from "react";
import { driverFor, finishStep, steppedUp, useSession } from "@/data/session";
import { explain, say } from "@/data/app";
import { Btn, Card, Field, IconDot, Txt } from "@/ui/kit";
import { Screen } from "@/ui/shell";

/** Rosters and health information ask who is holding the phone. The system checks again for itself. */
export function StepUp({ children, why, back }: { children: ReactNode; why: string; back?: boolean }) {
  const session = useSession();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  if (steppedUp(session)) return <>{children}</>;
  if (!session) return null;
  const driver = driverFor(session.way);
  const go = async () => {
    setBusy(true);
    try { const next = await driver.stepUp(session, code.trim()); if (next) await finishStep(session, next); } catch (e) { say(explain(e), true); }
    setBusy(false);
  };
  return (
    <Screen back={back} title="Confirm it’s you" detail={why}>
      <Card style={{ alignItems: "center", paddingVertical: 28, maxWidth: 560, width: "100%", alignSelf: "center" }}>
        <IconDot name="key" size={72} />
        <Txt center>{driver.stepUpKind === "code" ? "Enter the code from your authenticator app." : session.way === "practice" ? "The real app asks for a passkey, fingerprint, face or authenticator code here." : "This opens the sign-in page for your second step."}</Txt>
        {driver.stepUpKind === "code" ? <Field label="6-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={8} style={{ minWidth: 200, textAlign: "center" }} /> : null}
        <Btn label="Confirm it’s me" tone="gold" onPress={go} busy={busy} />
      </Card>
    </Screen>
  );
}
