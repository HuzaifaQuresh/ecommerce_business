/**
 * PCB design & engineering services — one card on /pcb and one page at /pcb-services/<slug>.
 * Fabrication & assembly is NOT here: it has its own online quote (/quote, Gerber + BOM + CPL).
 */

export type PcbDesignServiceIcon =
  "layers" | "schematic" | "chip" | "signal" | "rewind" | "files" | "cube" | "check";

export type PcbDesignService = {
  slug: string;
  title: string;
  /** Short line for the card. */
  summary: string;
  icon: PcbDesignServiceIcon;
  badge: string;
  tags: string[];
  /** Page intro paragraph. */
  intro: string;
  /** "What we do" points. */
  points: { title: string; text: string }[];
  /** What the customer receives. */
  deliverables: string[];
  faq: { q: string; a: string }[];
  seoTitle: string;
  seoDescription: string;
  keywords: string;
};

export const PCB_DESIGN_TOOLS = ["KiCad", "EasyEDA", "Altium Designer", "Proteus", "PADS"];

export const PCB_DESIGN_PROCESS = [
  {
    title: "Send your idea",
    text: "A hand-drawn circuit, block diagram, reference design or component list is enough to start.",
  },
  {
    title: "Get a quote",
    text: "An engineer reviews the requirements and sends a fixed price and delivery time.",
  },
  {
    title: "Design & review",
    text: "Schematic, layout and 3D preview are shared with you for comments before release.",
  },
  {
    title: "Production files",
    text: "DRC/ERC-checked Gerber, drill, BOM and pick-and-place files, ready for any PCB factory.",
  },
];

export const PCB_DESIGN_SERVICES: PcbDesignService[] = [
  {
    slug: "pcb-layout-design",
    title: "Custom PCB Design & CAD Layout",
    summary:
      "Clean, production-ready layouts from single-layer to 4, 6 and more layers for IoT products, prototypes and industrial boards.",
    icon: "layers",
    badge: "Single → Multilayer",
    tags: ["Single-layer", "Double-layer", "4 / 6+ layers", "Manufacturing-ready"],
    intro:
      "Need a clean, production-ready PCB layout for your electronics project, IoT product or industrial prototype? We create professional software-based PCB layouts designed to manufacturing standards — from simple single-layer boards to high-density multilayer designs.",
    points: [
      {
        title: "Any board complexity",
        text: "Single-layer, double-layer and multilayer PCB layouts (4-layer, 6-layer and up), sized and stacked for your enclosure and budget.",
      },
      {
        title: "Complete CAD workflow",
        text: "Schematic capture, custom footprint creation, manual and impedance-controlled routing, and 3D board visualisation.",
      },
      {
        title: "Built to be manufactured",
        text: "Track widths, clearances, drill sizes and panel rules that match what PCB factories can actually produce.",
      },
      {
        title: "Strict checks",
        text: "Every design passes DRC (Design Rule Check) and ERC (Electrical Rule Check) before files are released.",
      },
    ],
    deliverables: [
      "Gerber files and NC drill files",
      "Bill of Materials (BOM)",
      "Pick-and-place (CPL) file",
      "Native CAD source files",
      "3D board preview",
    ],
    faq: [
      {
        q: "How many layers can you design?",
        a: "Single-layer, double-layer and multilayer boards — 4-layer, 6-layer and higher, depending on the circuit's density and signal needs.",
      },
      {
        q: "Can I manufacture the files anywhere?",
        a: "Yes. The Gerber, drill, BOM and CPL files are ready to upload to JLCPCB, PCBWay or any PCB house — or to SmartZone for fabrication and assembly.",
      },
    ],
    seoTitle: "Custom PCB Design & Layout Services in Pakistan | SmartZone",
    seoDescription:
      "Professional PCB design and CAD layout in Pakistan: single, double and multilayer (4/6+ layers) boards with DRC/ERC checks, Gerber, BOM and CPL files.",
    keywords:
      "PCB design Pakistan, PCB layout service, multilayer PCB design, 4 layer PCB design, PCB designer Islamabad, KiCad Altium PCB design",
  },
  {
    slug: "schematic-capture",
    title: "Schematic Capture & Custom Footprints",
    summary:
      "From a hand-drawn circuit or block diagram to a clean, verified schematic with accurate footprints for every part.",
    icon: "schematic",
    badge: "Circuit to CAD",
    tags: ["Schematic capture", "Custom footprints", "ERC checked", "Symbol libraries"],
    intro:
      "Turn your circuit idea into a clean, readable schematic. We draw the full circuit in professional CAD software and create accurate symbols and footprints for every component, so the PCB layout starts on a solid base.",
    points: [
      {
        title: "From any starting point",
        text: "Hand-drawn sketches, block diagrams, datasheet reference circuits or an existing component list.",
      },
      {
        title: "Custom footprint creation",
        text: "Footprints drawn from manufacturer datasheets, with correct pads, pin-1 marks, courtyard and 3D model.",
      },
      {
        title: "ERC verified",
        text: "Electrical Rule Check for unconnected pins, power conflicts and net naming before layout begins.",
      },
      {
        title: "Readable and documented",
        text: "Clear sheets, net labels and notes, so your team can maintain the design later.",
      },
    ],
    deliverables: [
      "Schematic PDF and native source files",
      "Component symbols and footprint library",
      "Netlist ready for PCB layout",
      "Initial Bill of Materials (BOM)",
    ],
    faq: [
      {
        q: "Do I need a finished circuit to start?",
        a: "No. A sketch, block diagram or list of the functions you need is enough — we can complete the circuit design with you.",
      },
      {
        q: "Which software do you use?",
        a: "KiCad, EasyEDA, Altium Designer, Proteus and PADS. Tell us if you need files in a specific tool.",
      },
    ],
    seoTitle: "Schematic Capture & Footprint Design Service Pakistan | SmartZone",
    seoDescription:
      "Schematic capture and custom footprint creation in KiCad, EasyEDA, Altium, Proteus and PADS — ERC-checked circuits ready for PCB layout. SmartZone Pakistan.",
    keywords:
      "schematic capture service, schematic design Pakistan, footprint creation, KiCad schematic, Altium schematic design",
  },
  {
    slug: "smd-component-selection",
    title: "SMD Component Selection & BOM Optimization",
    summary:
      "Cost-effective, easy-to-source SMD parts (0402, 0603, 0805, QFN, LQFP, BGA) with full LCSC / Mouser / DigiKey BOM matching.",
    icon: "chip",
    badge: "BOM cost reduction",
    tags: ["0402 / 0603 / 0805", "QFN / LQFP / BGA", "LCSC · Mouser · DigiKey", "Lower BOM cost"],
    intro:
      "The right parts make a board cheaper, smaller and easier to build. We select optimal SMD packages that are in stock and cost-effective, and match your whole BOM against LCSC, Mouser and DigiKey.",
    points: [
      {
        title: "Smart package choice",
        text: "0402, 0603, 0805, QFN, LQFP and BGA packages chosen for size, assembly yield and price.",
      },
      {
        title: "Availability first",
        text: "Parts with healthy stock and second sources, so production is not blocked by a single shortage.",
      },
      {
        title: "Full BOM matching",
        text: "Every line matched to LCSC, Mouser or DigiKey part numbers, with alternatives where needed.",
      },
      {
        title: "Cost reduction",
        text: "Compact SMD footprints and consolidated values to cut BOM cost and assembly time.",
      },
    ],
    deliverables: [
      "Matched BOM with manufacturer part numbers",
      "Supplier part numbers (LCSC / Mouser / DigiKey)",
      "Approved alternatives for key parts",
      "Footprints for the selected packages",
    ],
    faq: [
      {
        q: "Can you reduce the cost of my existing BOM?",
        a: "Yes. Send your current BOM and we suggest equivalent, in-stock parts and package changes that lower cost without changing the function.",
      },
      {
        q: "Can SmartZone also buy the parts?",
        a: "Yes — through our component sourcing service, or as part of PCB assembly.",
      },
    ],
    seoTitle: "SMD Component Selection & BOM Optimization Pakistan | SmartZone",
    seoDescription:
      "SMD part selection (0402, 0603, 0805, QFN, LQFP, BGA) and BOM cost reduction with LCSC, Mouser and DigiKey matching. SmartZone PCB engineering, Pakistan.",
    keywords:
      "SMD component selection, BOM optimization, BOM cost reduction, LCSC BOM matching, SMD parts Pakistan",
  },
  {
    slug: "signal-integrity-routing",
    title: "High-Speed Routing & Signal Integrity",
    summary:
      "Impedance-controlled routing, solid ground planes, EMI/EMC care and thermal vias for reliable, noise-free boards.",
    icon: "signal",
    badge: "Noise-free layout",
    tags: ["Impedance control", "Ground planes", "EMI / EMC", "Thermal vias"],
    intro:
      "Fast signals, radios and power stages need careful layout. We route for clean signal integrity, proper grounding and good thermal behaviour, so your board works the first time.",
    points: [
      {
        title: "High-speed routing",
        text: "Length-matched and impedance-controlled traces for USB, Ethernet, DDR, RF and fast digital buses.",
      },
      {
        title: "Grounding & planes",
        text: "Continuous ground planes, short return paths and correct layer stack-up.",
      },
      {
        title: "EMI / EMC minimisation",
        text: "Placement, filtering and routing that reduce noise and help pass compliance testing.",
      },
      {
        title: "Thermal management",
        text: "Copper pours and thermal vias under regulators, drivers and power parts.",
      },
    ],
    deliverables: [
      "Routed layout with stack-up and impedance notes",
      "Gerber and drill files",
      "Design notes for critical nets",
      "3D board preview",
    ],
    faq: [
      {
        q: "Do you design impedance-controlled boards?",
        a: "Yes. We define the stack-up and trace widths for the target impedance and note them for the factory.",
      },
      {
        q: "Can you fix a noisy existing board?",
        a: "Yes. We review the current layout and re-route the problem areas — grounding, return paths and decoupling.",
      },
    ],
    seoTitle: "High-Speed PCB Routing & Signal Integrity Pakistan | SmartZone",
    seoDescription:
      "High-speed and impedance-controlled PCB routing, ground planes, EMI/EMC minimisation and thermal design for reliable boards. SmartZone, Pakistan.",
    keywords:
      "high speed PCB routing, signal integrity PCB, impedance controlled PCB, EMI EMC PCB design, PCB thermal design",
  },
  {
    slug: "pcb-reverse-engineering",
    title: "Reverse Engineering & SMD Redesign",
    summary:
      "Rebuild schematics and layouts from existing boards, or convert old through-hole circuits into compact SMD designs.",
    icon: "rewind",
    badge: "Rebuild & modernise",
    tags: ["Schematic recovery", "Layout reconstruction", "THT → SMD", "Compact redesign"],
    intro:
      "Lost the design files, or need a smaller, modern version of an old board? We reconstruct the schematic and PCB layout from existing hardware or reference designs, and can redesign through-hole circuits as compact SMD boards.",
    points: [
      {
        title: "Schematic reconstruction",
        text: "The circuit traced from your existing board or reference design and redrawn as a clean schematic.",
      },
      {
        title: "Layout reconstruction",
        text: "A new PCB layout matching the original board's size, connectors and mounting holes.",
      },
      {
        title: "Through-hole to SMD",
        text: "Old THT circuits converted to compact SMD layouts that are cheaper to assemble.",
      },
      {
        title: "Improvements included",
        text: "Obsolete parts replaced with available ones, and known weak points fixed during the redesign.",
      },
    ],
    deliverables: [
      "Reconstructed schematic and source files",
      "New PCB layout with Gerber and drill files",
      "Updated BOM with available parts",
      "Pick-and-place (CPL) file",
    ],
    faq: [
      {
        q: "What do you need from me?",
        a: "The physical board (or clear photos of both sides) and any documents you have. We tell you how to send the sample when we quote.",
      },
      {
        q: "Will the new board fit my existing enclosure?",
        a: "Yes, we keep the outline, connectors and mounting holes unless you ask for a smaller design.",
      },
    ],
    seoTitle: "PCB Reverse Engineering & SMD Redesign Pakistan | SmartZone",
    seoDescription:
      "PCB reverse engineering: schematic and layout reconstruction from existing boards, and through-hole to compact SMD redesign. SmartZone, Islamabad, Pakistan.",
    keywords:
      "PCB reverse engineering Pakistan, schematic reconstruction, PCB redesign, through hole to SMD conversion, PCB clone design",
  },
  {
    slug: "pcb-manufacturing-files",
    title: "Gerber, Drill, BOM & CPL File Preparation",
    summary:
      "DRC-checked Gerber, NC drill, BOM and pick-and-place files, ready to upload to JLCPCB, PCBWay or any factory.",
    icon: "files",
    badge: "Factory-ready files",
    tags: ["Gerber RS-274X", "NC drill", "BOM", "Pick-and-place (CPL)"],
    intro:
      "Have a design but not sure the files are right for production? We prepare and verify the complete manufacturing package — Gerber, drill, BOM and pick-and-place — so the factory can build your board without questions.",
    points: [
      {
        title: "Verified Gerber & drill",
        text: "All copper, mask, silkscreen, paste and outline layers plus NC drill files, checked against the factory's rules.",
      },
      {
        title: "Assembly files",
        text: "BOM with part numbers and a pick-and-place (CPL) file with correct positions, rotations and sides.",
      },
      {
        title: "Fixed before you order",
        text: "Missing outlines, wrong units, rotated parts and footprint mismatches found and corrected.",
      },
      {
        title: "Any factory",
        text: "Formatted for JLCPCB, PCBWay, local Pakistani fabs, or SmartZone fabrication and assembly.",
      },
    ],
    deliverables: [
      "Gerber files (RS-274X) and NC drill files",
      "Bill of Materials (BOM)",
      "Pick-and-place / centroid (CPL) file",
      "Fabrication and assembly notes",
    ],
    faq: [
      {
        q: "Can you check files I already have?",
        a: "Yes. Send your Gerber, BOM and CPL and we check them before you order, and fix any problems.",
      },
      {
        q: "Do you also manufacture the board?",
        a: "Yes — upload the files to our online PCB Fabrication & Assembly quote for a price.",
      },
    ],
    seoTitle: "Gerber, BOM & CPL File Preparation Service | SmartZone Pakistan",
    seoDescription:
      "Manufacturing file preparation: verified Gerber, NC drill, BOM and pick-and-place (CPL) files ready for JLCPCB, PCBWay or any PCB factory. SmartZone Pakistan.",
    keywords:
      "Gerber file preparation, Gerber check, BOM and CPL files, pick and place file, JLCPCB files, PCB manufacturing files Pakistan",
  },
  {
    slug: "pcb-3d-modeling",
    title: "3D Board Renders & 2D Dimension Drawings",
    summary:
      "Realistic 3D renders and accurate 2D drawings for enclosure design, approvals and product presentations.",
    icon: "cube",
    badge: "3D & mechanical",
    tags: ["3D renders", "STEP models", "2D dimension drawings", "Enclosure fit"],
    intro:
      "See your board before it is built. We provide realistic 3D board renders and 2D dimension drawings, so you can check enclosure fit, share the design with clients and plan mechanical parts.",
    points: [
      {
        title: "Realistic 3D renders",
        text: "Board and components rendered in 3D for reviews, presentations and marketing.",
      },
      {
        title: "Mechanical models",
        text: "STEP models of the assembled board for enclosure and product design.",
      },
      {
        title: "2D dimension drawings",
        text: "Outline, hole positions, connector locations and heights in a clear dimensioned drawing.",
      },
      {
        title: "Fit checks",
        text: "Clearance checks between the board, components and your enclosure.",
      },
    ],
    deliverables: [
      "3D renders (PNG)",
      "3D STEP model of the board",
      "2D dimension drawing (PDF / DXF)",
    ],
    faq: [
      {
        q: "Can I get a STEP file for my enclosure designer?",
        a: "Yes, we export a STEP model of the assembled board with component heights.",
      },
      {
        q: "Can you render a board designed elsewhere?",
        a: "Yes, send the design files and we prepare the 3D renders and drawings.",
      },
    ],
    seoTitle: "3D PCB Renders & 2D Dimension Drawings | SmartZone Pakistan",
    seoDescription:
      "Realistic 3D PCB renders, STEP models and 2D dimension drawings for enclosure design and product presentations. SmartZone PCB engineering, Pakistan.",
    keywords:
      "3D PCB render, PCB STEP model, PCB dimension drawing, PCB 3D modeling, enclosure fit PCB",
  },
  {
    slug: "pcb-design-review",
    title: "DRC / ERC Design Review",
    summary:
      "An engineer's check of your schematic and layout before you order: DRC, ERC, grounding and manufacturability.",
    icon: "check",
    badge: "Check before you build",
    tags: ["DRC", "ERC", "Manufacturability", "Grounding & thermal"],
    intro:
      "A mistake found before ordering is cheap; one found after is not. We review your schematic and PCB layout with strict DRC and ERC checks and an engineer's eye for grounding, thermal design and manufacturability.",
    points: [
      {
        title: "DRC & ERC",
        text: "Design Rule Check and Electrical Rule Check against your factory's capabilities.",
      },
      {
        title: "Signal & power review",
        text: "Grounding, decoupling, return paths and power routing checked for noise and reliability.",
      },
      {
        title: "Manufacturability",
        text: "Footprints, paste, spacing, silkscreen and panel details checked for clean assembly.",
      },
      {
        title: "Clear report",
        text: "A written list of issues with priorities and suggested fixes — or we fix them for you.",
      },
    ],
    deliverables: [
      "Review report with marked issues",
      "Suggested fixes for each issue",
      "Optional corrected design files",
    ],
    faq: [
      {
        q: "Which files do you need?",
        a: "Native CAD files are best (KiCad, EasyEDA, Altium, Proteus, PADS). Gerber + BOM + CPL also work for a manufacturing review.",
      },
      {
        q: "How long does a review take?",
        a: "It depends on the board size and layer count — you get the delivery time with your quote.",
      },
    ],
    seoTitle: "PCB Design Review — DRC / ERC Check | SmartZone Pakistan",
    seoDescription:
      "PCB design review before you order: DRC and ERC checks, grounding, thermal and manufacturability review with a clear report. SmartZone, Pakistan.",
    keywords:
      "PCB design review, DRC check, ERC check, PCB layout review, design for manufacturing PCB",
  },
];

export function getPcbDesignService(slug: string): PcbDesignService | undefined {
  return PCB_DESIGN_SERVICES.find((s) => s.slug === slug);
}
