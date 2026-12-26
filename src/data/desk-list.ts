import type { Out } from "@/contract/core";
import type { EventsContract } from "@/contract/events";

/**
 * The check-in list of one event, kept on the phone so the desk works with no signal. Only the last event opened
 * is kept. It goes when the event ends, at sign-out, and when the system says this person may no longer see it.
 */
export type DeskData = Out<EventsContract, "desk">;
export type DeskList = { person: string; data: DeskData };

/** Only names, parties and check-in state are kept. */
export const trimDesk = ({ event, parties }: DeskData): DeskData => ({
  event, parties: parties.map((r) => ({ id: r.id, label: r.label, lodging: "", people: r.people.map(({ id, name, checkedInAt, seeDesk }) => ({ id, name, checkedInAt, seeDesk })) })),
});
export const deskOver = (data: DeskData, now = Date.now()) => !(Date.parse(data.event.endsAt) > now);
/** Whether a saved list may still open: the same person, and an event that has not ended. */
export const deskFits = (saved: DeskList | null, person: string | null, now = Date.now()): saved is DeskList => !!saved && saved.person === person && !deskOver(saved.data, now);

type Answer = Out<EventsContract, "deskCheckIn">;
/** What a check-in sent late did not do, or null when everyone went in. No names: this may be saved. */
export const leftOut = ({ people }: Answer) => {
  const n = people.filter((p) => p.result === "see desk" || p.result === "not done").length;
  return n ? `${n} of ${people.length} ${people.length === 1 ? "person was" : "people were"} not checked in. Open the check-in list to see who.` : null;
};
const stop = (text: string) => (text.endsWith(".") ? text : `${text}.`);
/** The same, said on the screen while the person is still there. */
export const tellCheckIn = ({ people }: Answer) => {
  const names = (result: Answer["people"][number]["result"]) => people.filter((p) => p.result === result).map((p) => p.name).join(", ");
  const done = names("in"), before = names("already"), see = names("see desk"), not = people.filter((p) => p.result === "not done");
  return {
    text: [done && stop(`Checked in: ${done}`), before && stop(`Already checked in: ${before}`), see && stop(`Must see someone at the desk: ${see}`), ...not.map((p) => `${stop(`Not checked in: ${p.name}`)} ${p.why}`)].filter(Boolean).join(" "),
    bad: !!see || !!not.length,
  };
};
