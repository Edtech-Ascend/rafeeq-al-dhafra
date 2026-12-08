// Stub LibreTranslate on :5555 for the feature screenshots: real, hand-written translations of the
// demo phrases (phrases.json); any other text comes back unchanged.
import http from "node:http"; import fs from "node:fs";
const P = JSON.parse(fs.readFileSync(new URL("./phrases.json", import.meta.url)));
const T = {}; // source text -> { target lang: text }
for (const set of Object.values(P)) for (const [s, st] of Object.entries(set)) for (const [t, tt] of Object.entries(set)) if (s !== t) (T[st] ??= {})[t] = tt;
http.createServer((req, res) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
  res.setHeader("content-type", "application/json");
  if (req.url.startsWith("/languages")) return res.end(JSON.stringify(["en","ar","de","fr","es","ru","tr","zh","hi","ur","fa","bn","ta","ml","tl"].map((code) => ({ code }))));
  let q = "", target = ""; try { ({ q, target } = JSON.parse(b)); } catch {}
  const hit = T[q]?.[target];
  if (!hit) return res.end(JSON.stringify({ translatedText: q }));
  res.end(JSON.stringify({ translatedText: hit }));
}); }).listen(5555);
