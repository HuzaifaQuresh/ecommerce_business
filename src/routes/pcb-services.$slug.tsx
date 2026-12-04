import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, ChevronRight, Mail, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/site/PageLayout";
import { PcbDesignServiceCards, PcbServiceIcon } from "@/components/pcb/PcbDesignServiceCards";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import {
  getPcbDesignService,
  PCB_DESIGN_PROCESS,
  PCB_DESIGN_TOOLS,
} from "@/lib/pcb-design-services";
import {
  breadcrumbJsonLd,
  buildPageHead,
  faqPageJsonLd,
  ldJsonScript,
  servicePageJsonLd,
} from "@/lib/seo";
import {
  contactEmailFromSettings,
  contactPhoneFromSettings,
  DEFAULT_RECEIPT_DETAILS,
} from "@/lib/storefront-contact";

export const Route = createFileRoute("/pcb-services/$slug")({
  loader: ({ params: { slug } }) => {
    const service = getPcbDesignService(slug);
    if (!service) throw notFound();
    return service;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const s = loaderData;
    const path = `/pcb-services/${s.slug}`;
    return buildPageHead({
      title: s.seoTitle,
      description: s.seoDescription,
      path,
      keywords: s.keywords,
      scripts: [
        ldJsonScript(
          servicePageJsonLd({
            name: s.title,
            description: s.intro,
            path,
            serviceTypes: [s.title, ...s.tags],
          }),
        ),
        ldJsonScript(faqPageJsonLd(s.faq)),
        ldJsonScript(
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "PCB Services", path: "/pcb" },
            { name: s.title, path },
          ]),
        ),
      ],
    });
  },
  component: PcbServicePage,
});

function PcbServicePage() {
  const s = Route.useLoaderData();
  const { data: settings } = useSiteSettings();
  const phone = contactPhoneFromSettings(settings) || DEFAULT_RECEIPT_DETAILS.phone;
  const email = contactEmailFromSettings(settings);
  const whatsapp = phone
    ? `https://wa.me/${phone.replace(/[^0-9]/g, "").replace(/^0/, "92")}?text=${encodeURIComponent(
        `Hello SmartZone, I need a quote for: ${s.title}`,
      )}`
    : null;

  return (
    <div className="bg-[#F5F8FC] pb-14">
      {/* Hero */}
      <section className="bg-gradient-to-br from-[#0B192C] via-[#0B2545] to-[#0052B4] text-white">
        <PageContainer className="py-10 sm:py-14">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1 text-xs text-slate-300"
          >
            <Link to="/" className="hover:text-white">
              Home
            </Link>
            <ChevronRight className="h-3 w-3" />
            <Link to="/pcb" className="hover:text-white">
              PCB Services
            </Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-white">{s.title}</span>
          </nav>
          <div className="mt-5 flex items-start gap-4">
            <span className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-[#FF7A00] sm:flex">
              <PcbServiceIcon icon={s.icon} className="h-7 w-7" />
            </span>
            <div>
              <span className="inline-block rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-200">
                {s.badge}
              </span>
              <h1 className="mt-3 text-2xl font-bold leading-tight sm:text-4xl">{s.title}</h1>
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-200 sm:text-base">
                {s.intro}
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Button
                  asChild
                  size="lg"
                  className="min-h-[46px] bg-[#FF7A00] font-semibold text-white hover:bg-[#e86e00]"
                >
                  <Link to="/quote" search={{ service: "project_design" }}>
                    Request a design quote <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                {whatsapp ? (
                  <Button
                    asChild
                    size="lg"
                    variant="outline"
                    className="min-h-[46px] border-white/40 bg-white/10 font-semibold text-white hover:bg-white/20 hover:text-white"
                  >
                    <a href={whatsapp} target="_blank" rel="noopener noreferrer">
                      <Phone className="mr-2 h-4 w-4" /> WhatsApp an engineer
                    </a>
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        </PageContainer>
      </section>

      <PageContainer className="py-8 sm:py-12">
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-6">
            {/* What we do */}
            <section className="rounded-2xl border border-[#E7EDF6] bg-white p-5 sm:p-7">
              <h2 className="text-xl font-bold text-[#0B192C] sm:text-2xl">What we do</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {s.points.map((pt) => (
                  <div key={pt.title} className="rounded-xl bg-[#F5F8FC] p-4">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B192C]">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      {pt.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#2D3F5E]">{pt.text}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Process */}
            <section className="rounded-2xl border border-[#E7EDF6] bg-white p-5 sm:p-7">
              <h2 className="text-xl font-bold text-[#0B192C] sm:text-2xl">How it works</h2>
              <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {PCB_DESIGN_PROCESS.map((step, i) => (
                  <li key={step.title} className="relative rounded-xl border border-slate-100 p-4">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0052B4] text-sm font-bold text-white">
                      {i + 1}
                    </span>
                    <h3 className="mt-3 text-sm font-bold text-[#0B192C]">{step.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#2D3F5E]">{step.text}</p>
                  </li>
                ))}
              </ol>
            </section>

            {/* FAQ */}
            <section className="rounded-2xl border border-[#E7EDF6] bg-white p-5 sm:p-7">
              <h2 className="text-xl font-bold text-[#0B192C] sm:text-2xl">Common questions</h2>
              <div className="mt-4 divide-y divide-slate-100">
                {s.faq.map((f) => (
                  <details key={f.q} className="group py-3" open>
                    <summary className="cursor-pointer list-none text-sm font-semibold text-[#0B192C]">
                      {f.q}
                    </summary>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#2D3F5E]">{f.a}</p>
                  </details>
                ))}
              </div>
            </section>
          </div>

          {/* Side column */}
          <aside className="space-y-6">
            <section className="rounded-2xl border border-[#E7EDF6] bg-white p-5">
              <h2 className="text-base font-bold text-[#0B192C]">You receive</h2>
              <ul className="mt-3 space-y-2">
                {s.deliverables.map((d) => (
                  <li key={d} className="flex items-start gap-2 text-sm text-[#2D3F5E]">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0052B4]" />
                    {d}
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border border-[#E7EDF6] bg-white p-5">
              <h2 className="text-base font-bold text-[#0B192C]">Software we use</h2>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {PCB_DESIGN_TOOLS.map((t) => (
                  <span
                    key={t}
                    className="rounded-full border border-slate-200 bg-[#EEF4FA] px-3 py-1 text-xs font-semibold text-[#1F3A60]"
                  >
                    {t}
                  </span>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {s.tags.map((t) => (
                  <span
                    key={t}
                    className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#0052B4]"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </section>

            <section className="rounded-2xl bg-[#0B2545] p-5 text-white">
              <h2 className="text-base font-bold">Start your project</h2>
              <p className="mt-1.5 text-sm text-slate-300">
                Send your hand-drawn circuit, block diagram or component list for a quote.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <Button
                  asChild
                  className="bg-[#FF7A00] font-semibold text-white hover:bg-[#e86e00]"
                >
                  <Link to="/quote" search={{ service: "project_design" }}>
                    Request a design quote
                  </Link>
                </Button>
                {email ? (
                  <Button
                    asChild
                    variant="outline"
                    className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                  >
                    <a href={`mailto:${email}?subject=${encodeURIComponent(s.title)}`}>
                      <Mail className="mr-2 h-4 w-4" /> Email us
                    </a>
                  </Button>
                ) : null}
              </div>
            </section>

            <section className="rounded-2xl border border-[#E7EDF6] bg-white p-5">
              <h2 className="text-base font-bold text-[#0B192C]">Need the board built?</h2>
              <p className="mt-1.5 text-sm text-[#2D3F5E]">
                Upload your Gerber, BOM and CPL files for an instant fabrication and assembly price.
              </p>
              <Link
                to="/quote"
                search={{ service: "fabrication" }}
                className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-[#0052B4] hover:underline"
              >
                PCB Fabrication & Assembly Quote <ArrowRight className="h-4 w-4" />
              </Link>
            </section>
          </aside>
        </div>

        <section className="mt-10">
          <h2 className="text-xl font-bold text-[#0B192C] sm:text-2xl">More PCB design services</h2>
          <PcbDesignServiceCards excludeSlug={s.slug} className="mt-5" />
        </section>
      </PageContainer>
    </div>
  );
}
