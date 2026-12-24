/** Packs dist/web into one page, dist/practice.html, for showing people the practice app without installing it. */
import { readFileSync, writeFileSync } from "node:fs";
import { extname } from "node:path";
const root = new URL("../dist/web", import.meta.url).pathname;
const types = { ".jpg": "image/jpeg", ".png": "image/png", ".ttf": "font/ttf", ".otf": "font/otf" };
const page = readFileSync(`${root}/index.html`, "utf8");
const kept = new Map();
const inline = (js) => js.replace(/(["'])(\/assets\/[^"'?]+\.(?:jpg|png|ttf|otf))\1/g, (whole, q, path) => {
  try { if (!kept.has(path)) kept.set(path, `data:${types[extname(path)]};base64,${readFileSync(root + decodeURIComponent(path)).toString("base64")}`); return `${q}${kept.get(path)}${q}`; } catch { return whole; }
});
const scripts = [...page.matchAll(/<script src="([^"]+)"/g)].map((m) => `<script>${inline(readFileSync(root + m[1], "utf8")).replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--")}</script>`);
const style = page.match(/<style[^>]*>[\s\S]*?<\/style>/g)?.join("") ?? "";
writeFileSync(`${root}/../practice.html`, `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>IMAdventist app practice</title><meta name="claude:search" content="Practice version of a phone and tablet app for church events, clubs, community groups and summer camp. Choose a made-up person, such as a parent, club director, teacher or camp nurse, and tap through their screens. Navy, green and gold, with lake pictures and rounded cards."><meta name="viewport" content="width=device-width,initial-scale=1">${style}</head><body><div id="root"></div><script>
// The page may be served at any address. The app starts at its own first screen.
for (const name of ["pushState", "replaceState"]) { const real = history[name].bind(history); history[name] = (state, title, url) => { try { real(state, title, url); } catch { real(state, title); } }; }
history.replaceState(null, "", "/");
</script>${scripts.join("\n")}</body></html>`);
console.log(`dist/practice.html, ${kept.size} pictures and fonts inside`);
