// Rasterize the shared SVG logo instead of maintaining separate platform art.
// node scripts/generate-app-icons.mjs --sharp=/absolute/path/to/sharp/index.mjs
import { readFile, mkdir, readdir, copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const sharpModule = process.argv.find((arg) => arg.startsWith("--sharp="))?.slice(8);
const { default: sharp } = await import(sharpModule ? pathToFileURL(sharpModule).href : "sharp");
const svg = await readFile(path.join(root, "public/favicon.svg"));
const background = "#f8f6f0";
const output = (relative) => path.join(root, relative);
async function solidIcon(size, relative) {
  await mkdir(path.dirname(output(relative)), { recursive: true });
  await sharp(svg, { density: 1152 }).resize(size, size).flatten({ background }).png().toFile(output(relative));
}
for (const size of [192, 512, 1024]) await solidIcon(size, `public/icons/icon-${size}.png`);
await solidIcon(180, "public/apple-touch-icon.png");
await solidIcon(1024, "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png");
await copyFile(output("public/favicon.svg"), output("native-web/logo.svg"));

for (const [density, size, foreground] of [["mdpi",48,108],["hdpi",72,162],["xhdpi",96,216],["xxhdpi",144,324],["xxxhdpi",192,432]]) {
  const directory = `android/app/src/main/res/mipmap-${density}`;
  await solidIcon(size, `${directory}/ic_launcher.png`);
  const icon = await sharp(svg, { density: 1152 }).resize(size, size).flatten({ background }).png().toBuffer();
  const mask = Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${size/2}" cy="${size/2}" r="${size/2}" fill="white"/></svg>`);
  await sharp(icon).composite([{ input: mask, blend: "dest-in" }]).png().toFile(output(`${directory}/ic_launcher_round.png`));
  const sealSize = Math.round(foreground * 64 / 108);
  const seal = await sharp(svg, { density: 1152 }).resize(sealSize, sealSize).png().toBuffer();
  await sharp({ create: { width: foreground, height: foreground, channels:4, background: {r:0,g:0,b:0,alpha:0} } }).composite([{input:seal, gravity:"centre"}]).png().toFile(output(`${directory}/ic_launcher_foreground.png`));
}

async function splash(relative, width, height) {
  const size = Math.min(384, Math.round(Math.min(width, height) * .22));
  const logo = await sharp(svg, { density: 1152 }).resize(size, size).png().toBuffer();
  await sharp({ create: {width, height, channels:3, background} }).composite([{input:logo, gravity:"centre"}]).png().toFile(output(relative));
}
const iosSplash = "ios/App/App/Assets.xcassets/Splash.imageset";
for (const name of await readdir(output(iosSplash))) {
  if (name.endsWith(".png")) await splash(`${iosSplash}/${name}`, 2732, 2732);
}
for (const directory of await readdir(output("android/app/src/main/res"))) {
  if (!directory.startsWith("drawable")) continue;
  const relative = `android/app/src/main/res/${directory}/splash.png`;
  const dimensions = await sharp(output(relative)).metadata().catch(() => null);
  if (dimensions?.width && dimensions.height) await splash(relative, dimensions.width, dimensions.height);
}
console.log("Updated web, Android and iOS icons and splash artwork from public/favicon.svg");
