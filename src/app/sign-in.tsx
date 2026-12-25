import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { config, type SignInWay } from "@/config";
import { explain, say, signedIn } from "@/data/app";
import { driverFor } from "@/data/session";
import { people } from "@/practice/accounts";
import { Avatar, Btn, Card, Chips, Field, Grid, Row, Txt } from "@/ui/kit";
import { PopUp } from "@/ui/pop-up";
import { Screen } from "@/ui/shell";
import { useWebAddress } from "@/ui/web-address";

const names: Record<SignInWay, string> = { practice: "Practice", browser: "Sign in", text: "Text me a code", email: "Email me a code", password: "Password" };

export default function SignIn() { return <PopUp><Page /></PopUp>; }

function Page() {
  const router = useRouter();
  const [way, setWay] = useState<SignInWay>(config.signIn[0]!);
  const [id, setId] = useState("");
  const [secret, setSecret] = useState("");
  const [sent, setSent] = useState<{ challenge: string; hint: string } | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<string | null>(null);
  const open = useWebAddress();
  const close = () => { if (router.canGoBack()) router.back(); else router.replace("/"); };

  const finish = async (who = id) => {
    setBusy(who || "yes"); setError(null);
    try {
      const made = await driverFor(way).signIn({ way, id: who.trim(), secret: secret.trim(), challenge: sent?.challenge ?? null });
      if (made) { await signedIn(made); close(); }
    } catch (e) { if (way === "browser" || way === "practice") say(explain(e), true); else setError(explain(e)); }
    setBusy("");
  };
  const send = async () => {
    setBusy("send"); setError(null);
    try { setSent(await driverFor(way).sendCode!(way as "text" | "email", id.trim())); } catch (e) { setError(explain(e)); }
    setBusy("");
  };

  if (way === "practice") return (
    <Screen back signingIn title="Choose someone to try" detail="Everyone here is made up. Nothing you do leaves this device.">
      <Card style={{ paddingVertical: 8 }}><Grid min={300}>{people.map((p) => <Row key={p.id} first lead={<Avatar name={p.name} size={50} />} title={p.name} detail={p.text} onPress={() => { void finish(p.id); }} />)}</Grid></Card>
    </Screen>
  );
  const code = way === "text" || way === "email";
  return (
    <Screen back signingIn title="Welcome" detail="One sign-in for events, clubs and camp.">
      <View style={{ width: "100%", maxWidth: 560, alignSelf: "center", gap: 16 }}>
        {config.signIn.length > 1 ? <Chips label="How to sign in" value={way} onChange={(w) => { setWay(w); setSent(null); setSecret(""); setError(null); }} options={config.signIn.map((w) => [w, names[w]] as const)} /> : null}
        <Card style={{ gap: 16, padding: 20 }}>
          {way === "browser" ? <><Txt>You’ll sign in on the conference’s own page, then come right back here.</Txt><Btn wide tone="gold" label="Sign in" busy={!!busy} onPress={() => finish()} /></> : null}
          {way === "password" ? <><Field label="Email" value={id} onChangeText={setId} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="username" /><Field label="Password" value={secret} onChangeText={setSecret} secureTextEntry autoComplete="current-password" textContentType="password" error={error} /><Btn wide tone="gold" label="Sign in" busy={!!busy} disabled={!id || !secret} onPress={() => finish()} /></> : null}
          {code && !sent ? <><Field label={way === "text" ? "Mobile phone number" : "Email"} hint={way === "text" ? "The number on your account." : undefined} value={id} onChangeText={setId} keyboardType={way === "text" ? "phone-pad" : "email-address"} autoCapitalize="none" autoComplete={way === "text" ? "tel" : "email"} error={error} /><Btn wide tone="gold" label={way === "text" ? "Text me a code" : "Email me a code"} busy={!!busy} disabled={!id} onPress={send} /></> : null}
          {code && sent ? <><Txt>If that matches an account, a code is on its way to {sent.hint}.</Txt><Field label="Code" value={secret} onChangeText={setSecret} keyboardType="number-pad" autoComplete={way === "text" ? "sms-otp" : "one-time-code"} textContentType="oneTimeCode" maxLength={8} error={error} style={{ fontSize: 26, letterSpacing: 6, textAlign: "center" }} /><Btn wide tone="gold" label="Sign in" busy={busy !== "" && busy !== "send"} disabled={secret.length < 4} onPress={() => finish()} /><Btn tone="link" label="Send a new code" onPress={send} /></> : null}
        </Card>
        {config.privacyUrl ? <Btn tone="link" label="Privacy policy" onPress={() => open(config.privacyUrl)} /> : null}
      </View>
    </Screen>
  );
}
