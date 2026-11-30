import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { ArrowLeft, CircuitBoard, ExternalLink, Home, Pencil, Wifi } from "lucide-react";
import { SettingsEditor, type SettingsSectionId } from "@/components/admin/SiteSettingsEditor";

type PageId = "home" | "iot" | "pcb";

const PAGES: {
  id: PageId;
  title: string;
  path: string;
  section: SettingsSectionId;
  icon: typeof Home;
  edits: string;
}[] = [
  {
    id: "home",
    title: "Home page",
    path: "/",
    section: "settings-homepage",
    icon: Home,
    edits: "Hero banners, promo banners, shop-by-category, top brands, solutions strip",
  },
  {
    id: "iot",
    title: "IoT Solutions page",
    path: "/iot-solutions",
    section: "settings-iot",
    icon: Wifi,
    edits: "Hero photos and solution cards",
  },
  {
    id: "pcb",
    title: "PCB page",
    path: "/pcb",
    section: "settings-pcb",
    icon: CircuitBoard,
    edits: "Hero text, service cards and images, design flow, reviews",
  },
];

const searchSchema = z.object({
  page: z.enum(["home", "iot", "pcb"]).optional(),
});

export const Route = createFileRoute("/admin/pages")({
  validateSearch: searchSchema,
  component: AdminPages,
});

function AdminPages() {
  const { page } = Route.useSearch();
  const current = PAGES.find((p) => p.id === page);

  if (current) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/admin/pages"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#0052B4]"
          >
            <ArrowLeft className="h-4 w-4" /> All pages
          </Link>
          <a
            href={current.path}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:border-[#0052B4]/50"
          >
            View live page <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
        <SettingsEditor
          sections={[current.section]}
          title={`Edit: ${current.title}`}
          description={`Changes are saved per section and appear on smartzone.pk${current.path === "/" ? "" : current.path} straight away.`}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#0B192C]">Pages</h1>
        <p className="mt-1 text-sm text-slate-500">
          Choose a website page to edit its banners, text and images. Product pages are edited under
          Store → Products.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PAGES.map((p) => (
          <div
            key={p.id}
            className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#0052B4]/40 hover:shadow-md"
          >
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#F0F7FF] text-[#0052B4]">
              <p.icon className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-bold text-[#0B192C]">{p.title}</h2>
            <p className="font-mono text-xs text-slate-400">smartzone.pk{p.path === "/" ? "" : p.path}</p>
            <p className="mt-2 flex-1 text-sm text-slate-600">{p.edits}</p>
            <div className="mt-4 flex gap-2">
              <Link
                to="/admin/pages"
                search={{ page: p.id }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0052B4] px-3 py-2 text-sm font-semibold text-white hover:bg-[#004192]"
              >
                <Pencil className="h-4 w-4" /> Edit page
              </Link>
              <a
                href={p.path}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:border-[#0052B4]/50"
              >
                View <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
