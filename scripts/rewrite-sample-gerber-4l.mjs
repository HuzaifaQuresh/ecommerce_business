/** 4-layer 80×130 mm board (JLC attendance reference size). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const JSZip = require("jszip");
const outPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "sample-gerber-80x130.zip");

const header = (title, apertures) => `G04 ${title}*
%FSLAX46Y46*%
%MOMM*%
${apertures}
%LPD*%
G01*
`;
const um = (mm) => Math.round(mm * 1e6);
const move = (x, y) => `X${um(x)}Y${um(y)}D02*`;
const draw = (x, y) => `X${um(x)}Y${um(y)}D01*`;
const flash = (x, y) => `X${um(x)}Y${um(y)}D03*`;

const zip = new JSZip();
zip.file(
  "Gerber_BoardOutlineLayer.GKO",
  `${header("outline", "%ADD10C,0.150000*%")}D10*
${move(0, 0)}
${draw(130, 0)}
${draw(130, 80)}
${draw(0, 80)}
${draw(0, 0)}
M02*
`,
);
const traceGrid = (yBase) => {
  let g = "";
  for (let x = 15; x < 115; x += 8) {
    g += `${move(x, yBase)}${draw(x + 4, yBase + 2)}${draw(x + 4, yBase + 6)}`;
  }
  return g;
};
for (const [name, title] of [
  ["Gerber_TopLayer.GTL", "top"],
  ["Gerber_Inner1.G1", "in1"],
  ["Gerber_Inner2.G2", "in2"],
  ["Gerber_BottomLayer.GBL", "bottom"],
]) {
  zip.file(
    name,
    `${header(title, "%ADD10C,0.250000*%\n%ADD11R,1.200000X1.200000*%")}D10*
${traceGrid(20)}
${traceGrid(55)}
D11*
${flash(20, 15)}
${flash(40, 15)}
${flash(60, 15)}
${flash(80, 15)}
${flash(100, 15)}
${flash(20, 65)}
${flash(100, 65)}
M02*
`,
  );
}
for (const name of ["Gerber_TopSolderMaskLayer.GTS", "Gerber_BottomSolderMaskLayer.GBS"]) {
  zip.file(name, `${header("mask", "%ADD11R,1.400000X1.400000*%")}D11*
${flash(20, 15)}
${flash(40, 15)}
${flash(60, 15)}
${flash(80, 15)}
${flash(100, 15)}
M02*
`);
}
zip.file(
  "Gerber_TopSilkscreenLayer.GTO",
  `${header("silk", "%ADD10C,0.180000*%")}D10*
${move(22, 72)}
${draw(108, 72)}
${draw(108, 76)}
${draw(22, 76)}
${draw(22, 72)}
M02*
`,
);

const out = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
fs.writeFileSync(outPath, out);
console.log("wrote", outPath);