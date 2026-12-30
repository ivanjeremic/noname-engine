// Renders assets/icon.svg into every icon file upstream ships. Run: node noname/buildIcons.mjs
import * as NodeFSP from "node:fs/promises";
import * as NodeModule from "node:module";
import * as NodePath from "node:path";
import * as NodeURL from "node:url";

const here = NodePath.dirname(NodeURL.fileURLToPath(import.meta.url));
const root = NodePath.dirname(here);
const pnpm = NodePath.join(root, "node_modules/.pnpm");
const sharpFolder = (await NodeFSP.readdir(pnpm)).find((name) => name.startsWith("sharp@"));
const sharp = NodeModule.createRequire(NodePath.join(pnpm, sharpFolder, "node_modules/sharp/"))(
  "sharp",
);
const svg = await NodeFSP.readFile(NodePath.join(here, "assets/icon.svg"), "utf8");

const png = (size, rounded, margin = 0) => {
  const inner = Math.round(size * (1 - 2 * margin));
  const source = Buffer.from(svg.replace("INSET_RX", rounded ? "230" : "0"));
  const pad = Math.floor((size - inner) / 2);
  return sharp(source, { density: 144 })
    .resize(inner, inner)
    .extend({
      top: pad,
      left: pad,
      bottom: size - inner - pad,
      right: size - inner - pad,
      background: "#0000",
    })
    .png()
    .toBuffer();
};

const ico = async (sizes) => {
  const images = await Promise.all(sizes.map((size) => png(size, true)));
  const header = Buffer.alloc(6 + 16 * sizes.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  images.forEach((image, index) => {
    const entry = 6 + 16 * index;
    header.writeUInt8(sizes[index] % 256, entry);
    header.writeUInt8(sizes[index] % 256, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(image.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += image.length;
  });
  return Buffer.concat([header, ...images]);
};

const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];
const render = (name) => {
  if (name.endsWith(".ico")) return ico(ICO_SIZES);
  if (name.includes("macos")) return png(1024, true, 0.1);
  if (name.includes("ios")) return png(1024, false);
  if (name.includes("universal")) return png(1024, true);
  if (name.includes("apple-touch")) return png(180, false);
  const size = Number(/(\d+)x\1/.exec(name)?.[1]);
  return size ? png(size, true) : null;
};

for (const folder of ["assets/dev", "assets/nightly", "assets/prod", "apps/web/public"]) {
  for (const name of await NodeFSP.readdir(NodePath.join(root, folder))) {
    if (!/\.(png|ico)$/.test(name)) continue;
    const image = await render(name);
    if (image === null) throw new Error(`No rule for ${folder}/${name}`);
    await NodeFSP.writeFile(NodePath.join(root, folder, name), image);
  }
}
