/** Writes docs/API-CONTRACT.md from src/contract. Run `npm run contract` after changing a contract. */
import { writeFileSync } from "node:fs";
import { z } from "zod";
import type { Contract } from "../src/contract/core";
import { campContract } from "../src/contract/camp";
import { eventsContract } from "../src/contract/events";

type Js = { type?: string | string[]; properties?: Record<string, Js>; required?: string[]; items?: Js; enum?: unknown[]; const?: unknown; anyOf?: Js[]; additionalProperties?: Js | boolean; description?: string };
function show(s: Js, depth = 0): string {
  const pad = "  ".repeat(depth + 1);
  if (s.const !== undefined) return JSON.stringify(s.const);
  if (s.enum) return s.enum.map((v) => JSON.stringify(v)).join(" | ");
  if (s.anyOf) return s.anyOf.map((x) => show(x, depth)).join(" | ");
  if (s.type === "array") return `[${show(s.items ?? {}, depth)}]`;
  if (s.type === "object" && s.properties && Object.keys(s.properties).length) {
    const rows = Object.entries(s.properties).map(([k, v]) => `${pad}${k}${s.required?.includes(k) ? "" : "?"}: ${show(v, depth + 1)}${v.description ? `  // ${v.description}` : ""}`);
    const flat = `{ ${rows.map((r) => r.trim()).join(", ")} }`;
    if (flat.length < 100 && !flat.includes("//") && !flat.includes("\n")) return flat;
    return `{\n${rows.join("\n")}\n${"  ".repeat(depth)}}`;
  }
  if (s.type === "object") return typeof s.additionalProperties === "object" ? `{ [id]: ${show(s.additionalProperties, depth)} }` : "{}";
  return Array.isArray(s.type) ? s.type.join(" | ") : s.type ?? "any";
}
const schema = (t: z.ZodType, io: "input" | "output") => show(z.toJSONSchema(t, { io, unrepresentable: "any" }) as Js);
function section(title: string, contract: Contract) {
  const out = [`## ${title}`, ""];
  for (const [name, op] of Object.entries(contract)) {
    const tags = [op.open && "no sign-in needed", op.health && "health information", op.step && "needs the second step", op.unsaved && `never saved on the device${op.unsaved === true ? "" : ` when ${Object.entries(op.unsaved).map(([k, v]) => `\`${k}\` is \`${v}\``).join(" and ")}`}`, op.offline && "may be sent late, once per `rid`"].filter(Boolean).join("; ");
    out.push(`### \`${op.method} ${op.path}\``, "", `**${name}**${tags ? ` (${tags})` : ""}. ${op.note}`, "");
    const input = schema(op.input, "input");
    if (input !== "{}") out.push("Input", "", "```", input, "```", "");
    out.push("Answer", "", "```", schema(op.output, "output"), "```", "");
  }
  return out.join("\n");
}
export function contractDoc() {
  return `# What the app asks each system for

Written by \`npm run contract\` from \`src/contract/\`. Do not edit by hand. The wording is a proposal until each system's
project agrees to it.

## Rules for both systems

- **Addresses.** One base address for each system, such as \`https://<system>/api/app/v1\`. HTTPS only.
- **Who is asking.** \`Authorization: Bearer <token>\`. The token is that system's own, made after sign-in
  ([SIGN-IN.md](SIGN-IN.md)). Cookies are not used, so the website's same-origin checks do not apply here.
- **The system decides.** Every request is checked on the server. The app hides buttons only to be tidy.
- **Input.** Parts of the path come from the input. The rest is the query for \`GET\` and a JSON body for everything else.
- **A "no".** Any 4xx answer is \`{ "error": { "code": "...", "message": "..." } }\`. The message is shown to the person as it
  is, so write it in plain language. Codes the app acts on: \`SIGN_IN_REQUIRED\` (401), \`STEP_UP_REQUIRED\` (403),
  \`AGREEMENT_REQUIRED\` and \`CONDUCT_REQUIRED\` (409), \`USE_WEBSITE\` (409).
- **Sent late.** An input with a \`rid\` may arrive long after it was made, or twice. Do each \`rid\` once for each person and
  give the same kind of answer again.
- **Second step.** Anything marked health information or second step needs a recent second step. Without one, answer
  \`STEP_UP_REQUIRED\`.
- **Changes.** Adding a field is safe. Removing or renaming one needs a new version, because old apps stay on phones.
- **Health information never moves from one system to the other.** The app never copies it across.

${section("IMAdventist: events, clubs and community", eventsContract)}
${section("Camp Heritage camp system", campContract)}`;
}
if (process.argv[1]?.endsWith("write-contract.ts")) writeFileSync("docs/API-CONTRACT.md", contractDoc());
