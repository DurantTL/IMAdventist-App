import { Refusal } from "@/contract/core";
import { personById } from "@/practice/accounts";
import type { Driver } from "./types";

export const practiceDriver: Driver = {
  stepUpKind: "button",
  async signIn({ id }) {
    const p = personById(id);
    if (!p) throw new Refusal("Choose someone from the list.");
    return { personId: p.id, name: p.name, access: p.id, idToken: null, refresh: null, expiresAt: Number.MAX_SAFE_INTEGER, way: "practice", steppedUpAt: 0 };
  },
  renew: async () => null,
  stepUp: async (s) => ({ ...s, steppedUpAt: Date.now() }),
  systemToken: async (s) => s.personId,
  signOut: async () => {},
};
