import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const JSZip = require("jszip");
const outPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "sample-gerber.zip");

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

const pads = [];
for (let i = 0; i < 8; i++) {
  pads.push([20 + i * 2.54, 12], [20 + i * 2.54, 38]);
}
const vias = [[12, 25], [68, 25], [40, 25]];

const padFlashes = (aperture) => [aperture, ...pads.map(([x, y]) => flash(x, y))].join("\n");
const viaFlashes = (aperture) => [aperture, ...vias.map(([x, y]) => flash(x, y))].join("\n");

const traces = (offsetY) =>
  pads
    .filter(([, y]) => y === 12)
    .map(([x], i) => [move(x, 12), draw(x, 20 + offsetY + i * 0.4), draw(68, 20 + offsetY + i * 0.4)].join("\n"))
    .join("\n");

const zip = new JSZip();
zip.file(
  "Gerber_BoardOutlineLayer.GKO",
  `${header("Board outline", "%ADD10C,0.150000*%")}D10*
${move(0, 0)}
${draw(80, 0)}
${draw(80, 50)}
${draw(0, 50)}
${draw(0, 0)}
M02*
`,
);
zip.file(
  "Gerber_TopLayer.GTL",
  `${header("Top copper", "%ADD10C,0.300000*%\n%ADD11R,1.600000X1.600000*%\n%ADD12C,1.000000*%")}D10*
${traces(0)}
${padFlashes("D11*")}
${viaFlashes("D12*")}
M02*
`,
);
zip.file(
  "Gerber_BottomLayer.GBL",
  `${header("Bottom copper", "%ADD10C,0.300000*%\n%ADD11R,1.600000X1.600000*%\n%ADD12C,1.000000*%")}D10*
${move(5, 5)}
${draw(75, 5)}
${draw(75, 45)}
${draw(5, 45)}
${draw(5, 5)}
${padFlashes("D11*")}
${viaFlashes("D12*")}
M02*
`,
);
for (const [name, title] of [
  ["Gerber_TopSolderMaskLayer.GTS", "Top mask"],
  ["Gerber_BottomSolderMaskLayer.GBS", "Bottom mask"],
]) {
  zip.file(
    name,
    `${header(title, "%ADD11R,1.800000X1.800000*%\n%ADD12C,1.200000*%")}${padFlashes("D11*")}
${viaFlashes("D12*")}
M02*
`,
  );
}
zip.file(
  "Gerber_TopSilkscreenLayer.GTO",
  `${header("Top silk", "%ADD10C,0.200000*%")}D10*
${move(17, 9)}
${draw(41, 9)}
${draw(41, 15)}
${draw(17, 15)}
${draw(17, 9)}
${move(17, 35)}
${draw(41, 35)}
${draw(41, 41)}
${draw(17, 41)}
${draw(17, 35)}
M02*
`,
);
zip.file(
  "Gerber_Drill_PTH.DRL",
  `M48
METRIC,TZ
T1C0.800
T2C0.500
%
G05
T1
${pads.map(([x, y]) => `X${x.toFixed(3)}Y${y.toFixed(3)}`).join("\n")}
T2
${vias.map(([x, y]) => `X${x.toFixed(3)}Y${y.toFixed(3)}`).join("\n")}
M30
`,
);

const out = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
fs.writeFileSync(outPath, out);
console.log("wrote", outPath, out.length);
