/** Demo Gerber / BOM / CPL set for /quote testing (50×80 mm 2-layer board). */

export const PCB_SAMPLE_PATHS = {
  gerber2L: "/pcb-samples/SmartZone_Demo_2L_50x80mm_Gerber.zip",
  gerber4L: "/pcb-samples/SmartZone_Demo_4L_80x130mm_Gerber.zip",
  bom: "/pcb-samples/SmartZone_Sample_BOM.csv",
  cpl: "/pcb-samples/SmartZone_Sample_CPL.csv",
} as const;

export const SAMPLE_BOM_CSV =
  "Designator,Qty,Manufacturer Part Number,Footprint,Description\n" +
  "R1,1,RC0805JR-0710KL,0805,10k Resistor 5%\n" +
  "C1,1,CL21B104KBCNNNC,0805,100nF Ceramic Cap 50V\n" +
  "U1,1,ESP32-WROOM-32E,SMD-38,Wi-Fi & Bluetooth MCU\n" +
  "D1,1,1N4148W,SOD-123,Fast Switching Diode\n";

/** Coordinates in mm for 50×80 mm demo board (origin lower-left, typical centroid export). */
export const SAMPLE_CPL_CSV =
  "Designator,Mid X,Mid Y,Rotation,Layer\n" +
  "R1,12.50,25.40,0,Top\n" +
  "C1,15.20,25.40,90,Top\n" +
  "U1,30.00,45.00,0,Top\n" +
  "D1,18.00,12.50,180,Top\n";