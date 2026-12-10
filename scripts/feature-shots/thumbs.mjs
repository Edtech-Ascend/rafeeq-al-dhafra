// Small WebP copies for the /demo page, so a phone downloads ~15 KB per screenshot instead of ~60 KB.
// Run after shots.mjs or after new story posters: node scripts/feature-shots/thumbs.mjs
// - features/<lang>/<name>.webp: the top of each screenshot (what the card shows), 400 px wide.
// - media/<lang>/story.webp: the video poster, 960 px wide.
// The full .jpg stays and opens on tap. Bump SHOTS_V / STORY_V in src/app/demo/page.tsx after re-making them.
import { readdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = path.join(process.cwd(), "public", "demo");
let n = 0;
for (const lang of readdirSync(path.join(root, "features"))) {
  const dir = path.join(root, "features", lang);
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".jpg"))) {
    const src = path.join(dir, f);
    const { width, height } = await sharp(src).metadata();
    // The card is 390:600, cropped from the top.
    const h = Math.min(height, Math.round((width * 600) / 390));
    await sharp(src).extract({ left: 0, top: 0, width, height: h }).resize(400).webp({ quality: 72 }).toFile(src.replace(/\.jpg$/, ".webp"));
    n++;
  }
}
for (const lang of readdirSync(path.join(root, "media"))) {
  const src = path.join(root, "media", lang, "story.jpg");
  await sharp(src).resize(960).webp({ quality: 70 }).toFile(src.replace(/\.jpg$/, ".webp"));
  n++;
}
console.log("made", n, "webp files");
