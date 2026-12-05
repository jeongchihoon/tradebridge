#!/usr/bin/env node
/**
 * Puts a photo the user made with ChatGPT into its slot (docs/PHOTO_BRIEF.md).
 *
 *   npm run photos:import -- <image file> <slot>      e.g. npm run photos:import -- ~/Downloads/role-1.png role-1
 *
 * - Checks the shape: 3:2 for panel and home photos, 1:1 for "home-brands" (1% tolerance). It never crops, so a photo
 *   in the wrong shape is refused instead of being cut.
 * - Saves public/images/brand/<slot>.jpg: 1536 px wide (1:1 → 1024), JPEG quality 82, colours untouched,
 *   metadata removed.
 * - Points the slot in src/features/brand/photos.ts at the new file and adds a row to public/images/brand/CREDITS.md.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const [input, slot] = process.argv.slice(2);
if (!input || !slot) {
  console.error("사용법: npm run photos:import -- <사진 파일> <슬롯 이름>");
  process.exit(1);
}
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const photosTs = path.join(root, "src/features/brand/photos.ts");
const src = fs.readFileSync(photosTs, "utf8");
const line = new RegExp(`slot: "${slot}", photo: "([^"]+)"`);
const m = src.match(line);
if (!m) {
  console.error(`슬롯 "${slot}"을(를) photos.ts에서 찾지 못했습니다. docs/PHOTO_BRIEF.md의 슬롯 이름을 확인해 주세요.`);
  process.exit(1);
}
const square = /ratio: "1:1"/.test(src.slice(src.indexOf(`slot: "${slot}"`)).split("\n")[0]);
const want = square ? 1 : 3 / 2;

const meta = await sharp(input).metadata();
const ratio = meta.width / meta.height;
if (Math.abs(ratio - want) / want > 0.01) {
  console.error(`사진 비율이 맞지 않습니다: ${meta.width}×${meta.height}. 필요한 비율은 ${square ? "1:1 (1024×1024)" : "3:2 (1536×1024)"}입니다. 자르지 않고 멈춥니다.`);
  process.exit(1);
}
const outDir = path.join(root, "public/images/brand");
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, `${slot}.jpg`);
await sharp(input).resize({ width: square ? 1024 : 1536, withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toFile(out);

fs.writeFileSync(photosTs, src.replace(line, `slot: "${slot}", photo: "brand/${slot}"`));

const credits = path.join(outDir, "CREDITS.md");
if (!fs.existsSync(credits)) {
  fs.writeFileSync(credits, "# 브랜드 사진 출처\n\nTradeBridge 운영자가 ChatGPT 이미지 생성으로 직접 만든 사진입니다(프롬프트: docs/PHOTO_BRIEF.md). 실제 회사·제품·인물을 나타내지 않습니다.\n\n| 파일 | 슬롯 | 만든 날 |\n|---|---|---|\n");
}
const row = `| \`${slot}.jpg\` | ${slot} | ${new Date().toISOString().slice(0, 10)} |\n`;
const c = fs.readFileSync(credits, "utf8");
if (!c.includes(`\`${slot}.jpg\``)) fs.appendFileSync(credits, row);

const kb = Math.round(fs.statSync(out).size / 1024);
console.log(`완료: ${path.relative(root, out)} (${kb} KB). 이전 사진: ${m[1]}`);
