/**
 * Serves the practice systems over HTTP, so the live client can be tested before the real systems have
 * an app API. Made-up data, in memory. `npm run mock`, then see docs/CONNECTING.md.
 * The token is a practice person's id, such as `dana`. It must never be put on the internet.
 */
import { createServer } from "node:http";
import { Refusal, type Contract } from "../src/contract/core";
import { practiceCamp } from "../src/practice/camp";
import { practiceEvents } from "../src/practice/events";
import { personById } from "../src/practice/accounts";

function match(contract: Contract, method: string, path: string) {
  const parts = path.split("/");
  const fits = Object.entries(contract).flatMap(([name, op]) => {
    const want = op.path.split("/");
    if (op.method !== method || want.length !== parts.length) return [];
    const values: Record<string, string> = {};
    for (let i = 0; i < want.length; i++) {
      if (want[i]!.startsWith(":")) values[want[i]!.slice(1)] = decodeURIComponent(parts[i]!);
      else if (want[i] !== parts[i]) return [];
    }
    return [{ name, values }];
  });
  // A fixed word wins over a `:part`, so /groups/agreement is not read as a group.
  return fits.sort((a, b) => Object.keys(a.values).length - Object.keys(b.values).length)[0];
}

export function mockServer() {
  const systems = { "/events/v1": practiceEvents(), "/camp/v1": practiceCamp() };
  return createServer(async (req, res) => {
    const reply = (status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store", "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }); res.end(JSON.stringify(body)); };
    if (req.method === "OPTIONS") return reply(200, {});
    try {
      const url = new URL(req.url!, "http://localhost");
      const [base, system] = Object.entries(systems).find(([b]) => url.pathname.startsWith(b + "/")) ?? [];
      const hit = system && match(system.contract, req.method!, url.pathname.slice(base!.length));
      if (!system || !hit) return reply(404, { error: { code: "NOT_FOUND", message: "Not found." } });
      let raw = "";
      for await (const chunk of req) raw += chunk;
      const token = req.headers.authorization?.replace(/^Bearer /, "") ?? null;
      const input = { ...Object.fromEntries(url.searchParams), ...(raw ? JSON.parse(raw) : {}), ...hit.values };
      reply(200, (system as ReturnType<typeof practiceEvents>).run(personById(token)?.id ?? null, hit.name as never, input));
    } catch (e) {
      if (e instanceof Refusal) return reply(e.status, { error: { code: e.code, message: e.message } });
      console.error(e);
      reply(500, { error: { code: "SERVER_ERROR", message: "Something went wrong." } });
    }
  });
}

if (process.argv[1]?.endsWith("mock-server.ts")) {
  const port = Number(process.env.PORT ?? 4600);
  mockServer().listen(port, "127.0.0.1", () => console.log(`Practice systems on http://localhost:${port}/events/v1 and /camp/v1`));
}
