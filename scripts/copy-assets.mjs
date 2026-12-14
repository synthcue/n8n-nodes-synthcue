import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const srcDir = path.join(rootDir, "nodes", "SynthCue");
const destDir = path.join(rootDir, "dist", "nodes", "SynthCue");

fs.mkdirSync(destDir, { recursive: true });
for (const file of ["synthcue.svg", "SynthCue.node.json"]) {
  fs.copyFileSync(path.join(srcDir, file), path.join(destDir, file));
}
console.log("Copied SynthCue node assets into dist/nodes/SynthCue/");
