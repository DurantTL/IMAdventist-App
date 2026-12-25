import type { EventRole } from "@/contract/events";
import type { CampRole } from "@/contract/camp";

/** Made-up people for trying the app. The sign-in choice does not change them. */
export type PracticePerson = { id: string; name: string; text: string; roles: EventRole[]; camp: CampRole | null; family: boolean; adult: boolean; /** An area coordinator looks after these kinds of club only. */ ministries?: ("pathfinder" | "adventurer")[] };

export const people: PracticePerson[] = [
  { id: "morgan", name: "Morgan Reed", text: "Parent of Riley and Jordan", roles: ["parent"], camp: null, family: true, adult: true },
  { id: "dana", name: "Dana Sample", text: "Club director", roles: ["director"], camp: null, family: false, adult: true },
  { id: "jo", name: "Jo Sample", text: "Teen leader in training, 16", roles: ["teen"], camp: null, family: false, adult: false },
  { id: "alex", name: "Alex Placeholder", text: "Honor teacher", roles: ["teacher"], camp: null, family: false, adult: true },
  { id: "robin", name: "Robin Sample", text: "School music teacher", roles: ["music"], camp: null, family: false, adult: true },
  { id: "taylor", name: "Taylor Example", text: "Youth department staff", roles: ["staff"], camp: null, family: false, adult: true },
  { id: "jamie", name: "Jamie Sample", text: "Area coordinator, Pathfinder clubs", roles: ["areaCoordinator"], camp: null, family: false, adult: true, ministries: ["pathfinder"] },
  { id: "reese", name: "Reese Example", text: "Youth admin, every club", roles: ["youthAdmin"], camp: null, family: false, adult: true },
  { id: "blair", name: "Blair Placeholder", text: "Clubs administrator", roles: ["clubsAdmin"], camp: null, family: false, adult: true },
  { id: "skyler", name: "Skyler Example", text: "Youth director and camp director", roles: ["youthAdmin", "clubsAdmin"], camp: "director", family: false, adult: true },
  { id: "sam", name: "Sam Sample", text: "Camp director", roles: [], camp: "director", family: false, adult: true },
  { id: "noel", name: "Noel Example", text: "Camp nurse", roles: [], camp: "nurse", family: false, adult: true },
  { id: "pat", name: "Pat Moreno", text: "Camp counselor", roles: [], camp: "counselor", family: false, adult: true },
  { id: "kim", name: "Kim Placeholder", text: "Camp office", roles: [], camp: "office", family: false, adult: true },
];
export const personById = (id: string | null) => people.find((p) => p.id === id) ?? null;
