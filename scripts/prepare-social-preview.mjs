import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(resolve(root, "assets/brand/social-preview.png.b64"), "utf8").trim();
const image = Buffer.from(source, "base64");
if (image.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
  throw new Error("Social preview source is not a PNG image");
}
const width = image.readUInt32BE(16);
const height = image.readUInt32BE(20);
if (width !== 600 || height !== 315) {
  throw new Error(`Social preview must be 600x315; received ${width}x${height}`);
}
writeFileSync(resolve(root, "assets/brand/social-preview.png"), image);
console.log(`Prepared Facebook social preview image (${width}x${height})`);
