import { useRouter, type Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { config } from "@/config";
import { outbox, resetPractice, say, signOut, useDo, useRead, useWaiting } from "@/data/app";
import { groupOpen } from "@/data/areas";
import { usePerson } from "@/data/person";
import { forgetPrefs, setPrefs, usePrefs } from "@/data/prefs";
import { turnOnAlerts } from "@/features/alerts";
import { Avatar, Btn, Card, Chips, Cols, Field, Loaded, Pill, Row, Txt } from "@/ui/kit";
import { Screen, Sheet } from "@/ui/shell";
import { useWebAddress } from "@/ui/web-address";
import { useLayout } from "@/ui/theme";
import { count } from "@/ui/when";

export default function Me() {
  const router = useRouter();
  const p = usePerson();
  const { nav } = useLayout();
  const me = useRead("events", "me", {});
  const open = useWebAddress();
  const waiting = useWaiting();
  const [edit, setEdit] = useState(false), [leave, setLeave] = useState(false), [remove, setRemove] = useState(false);
  const more = nav === "side" ? [] : p.tabs.more;
  const about = (
    <Card title="About the app">
      <Row first icon="shield" title="Privacy policy" onPress={() => { void open(config.privacyUrl); }} /><Row icon="doc" title="Terms" onPress={() => { void open(config.termsUrl); }} />
      {config.practice ? <><Row icon="clock" title="Practice with no signal" detail="See how saved work waits and sends" onPress={() => router.push("/waiting")} /><Row icon="box" title="Start practice over" detail="Puts the made-up data back" onPress={() => { resetPractice(); say("Practice data is back to the start."); }} /></> : null}
      <Txt kind="small" soft>IMAdventist, by the Iowa-Missouri Conference of Seventh-day Adventists. Version {config.version}{config.practice ? ", practice" : ""}.</Txt>
    </Card>
  );
  if (p.visitor) return <Screen title="Me"><Cols even><Card title="Sign in"><Txt soft>See your passes, groups and family.</Txt><Btn wide tone="gold" label="Sign in" onPress={() => router.push("/sign-in")} /></Card><View style={{ gap: 16 }}><Looks />{about}</View></Cols></Screen>;
  return (
    <Screen>
      <Loaded from={me}>{(d) => <>
        <Card style={{ alignItems: "center", gap: 7, paddingVertical: 24 }}><Avatar name={d.name} size={104} /><Txt kind="h1" center>{d.name}</Txt><View><Pill tone="ok">{p.campRole && !p.both ? `Camp ${p.campRole}` : d.roleText}</Pill></View><View><Btn small label="Edit profile" onPress={() => setEdit(true)} /></View></Card>
        <Cols even>
          <View style={{ gap: 16 }}>
            <Card title="Mine">{[...more.map((t) => ({ t: t.label, icon: t.icon, href: t.href })), ...(groupOpen("events") ? [{ t: "My passes", icon: "pass", href: "/events/passes" }] : []), { t: "Alerts", icon: "bell", href: "/notices" }].map((x, i) => <Row key={x.href} first={i === 0} icon={x.icon} title={x.t} onPress={() => router.navigate(x.href as Href)} />)}{waiting.length ? <Row icon="clock" title="Waiting to send" badge={waiting.length} onPress={() => router.push("/waiting")} /> : null}</Card>
            <Card title="Been to">{d.history.map((h, i) => <Row key={h.id} first={i === 0} icon="events" title={h.title} detail={h.when} />)}</Card>
          </View>
          <View style={{ gap: 16 }}>
            <Looks />
            <Card title="Alerts and safety"><Row first icon="bell" title="Turn on phone alerts" detail="They say something is new, never the words" onPress={() => { void turnOnAlerts(); }} /><Row icon="shield" title="People I’ve hidden" onPress={() => router.push("/me/hidden")} /></Card>
            {about}
            <Card title="My account"><Btn label="Sign out" onPress={() => setLeave(true)} /><Btn tone="link" label="Delete my account" onPress={() => setRemove(true)} /></Card>
          </View>
        </Cols>
        {edit ? <Edit phone={d.phone} onClose={() => setEdit(false)} /> : null}
      </>}</Loaded>
      {me.data ? null : <Btn label="Sign out" onPress={() => setLeave(true)} />}
      <Sheet open={leave} title="Sign out?" onClose={() => setLeave(false)}>{waiting.length ? <Txt bold>{count(waiting.length, "saved change has", "saved changes have")} not been sent. Signing out deletes them from this device.{waiting.some((w) => w.health) ? " Some of it is camp health work, so send it or write it down first." : ""}</Txt> : <Txt>What this device saved for you is cleared.</Txt>}{waiting.length ? <Btn wide tone="gold" label="Send them now" onPress={async () => { if (!await outbox.flush()) { setLeave(false); router.push("/waiting"); } }} /> : null}<Btn wide tone={waiting.length ? "red" : "gold"} label={waiting.length ? "Sign out and delete them" : "Sign out"} onPress={async () => { setLeave(false); router.replace("/"); await signOut(); }} /></Sheet>
      <Sheet open={remove} title="Delete my account" onClose={() => setRemove(false)}><Remove onDone={() => { setRemove(false); router.replace("/"); }} /></Sheet>
    </Screen>
  );
}
function Looks() {
  const prefs = usePrefs();
  return <Card title="How it looks"><Txt kind="label">Words</Txt><Chips label="Size of words" value={prefs.text} onChange={(text) => setPrefs({ text })} options={[["normal", "Normal"], ["large", "Large"], ["largest", "Largest"]]} /><Txt kind="label">Colors</Txt><Chips label="Colors" value={prefs.theme} onChange={(theme) => setPrefs({ theme })} options={[["auto", "Same as device"], ["light", "Light"], ["dark", "Dark"]]} /></Card>;
}
function Edit({ phone, onClose }: { phone: string; onClose: () => void }) {
  const save = useDo("events", "saveMe", { done: "Saved." });
  const [t, setT] = useState(phone);
  return <Sheet open title="Edit profile" onClose={onClose}><Field label="Mobile phone" hint="Only the conference sees it." value={t} onChangeText={setT} keyboardType="phone-pad" autoComplete="tel" /><Btn wide tone="gold" label="Save" busy={save.busy} onPress={async () => { if (await save.run({ phone: t })) onClose(); }} /></Sheet>;
}
function Remove({ onDone }: { onDone: () => void }) {
  const go = useDo("events", "deleteAccount");
  const [word, setWord] = useState("");
  return <><Txt>This asks the conference to delete your account, posts and messages. Records the conference must keep, such as payments and signed forms, stay as the privacy policy says.</Txt><Txt>If you have a camp family account, camp keeps its own records. Message the camp office to delete those.</Txt><Field label="Type DELETE to go on" value={word} onChangeText={setWord} autoCapitalize="characters" /><Btn wide tone="red" label="Delete my account" disabled={word.trim().toUpperCase() !== "DELETE"} busy={go.busy} onPress={async () => { if (await go.run({})) { say("Your account will be deleted. You are signed out."); onDone(); forgetPrefs(); await signOut(); } }} /></>;
}
