// Copies the OCR engine into public/ so screenshot scanning works offline and never hits a CDN.
// Runs automatically before `npm run dev` and `npm run build`.
import { cpSync, mkdirSync, readdirSync } from "node:fs";

const out = "public/tesseract";
mkdirSync(`${out}/lang`, { recursive: true });
cpSync("node_modules/tesseract.js/dist/worker.min.js", `${out}/worker.min.js`);
for (const f of readdirSync("node_modules/tesseract.js-core")) {
  if (f.endsWith("-lstm.wasm.js")) cpSync(`node_modules/tesseract.js-core/${f}`, `${out}/${f}`);
}
cpSync("node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", `${out}/lang/eng.traineddata.gz`);
console.log("OCR assets copied to", out);
