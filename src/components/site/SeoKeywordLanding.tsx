import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/site/PageLayout";
import type { SeoKeywordLanding } from "@/lib/seo-keyword-landings";
import {
  breadcrumbJsonLd,
  buildPageHead,
  collectionPageJsonLd,
  faqPageJsonLd,
  ldJsonScript,
} from "@/lib/seo";
import { speakableWebPageJsonLd } from "@/lib/geo-aeo";

export function seoKeywordHead(page: SeoKeywordLanding) {
  return buildPageHead({
    title: page.title,
    description: page.description,
    path: page.path,
    keywords: page.keywords,
    scripts: [
      ldJsonScript(
        collectionPageJsonLd({
          name: page.title,
          description: page.description,
          urlPath: page.path,
        }),
      ),
      ldJsonScript(
        speakableWebPageJsonLd({
          name: page.title,
          description: page.description,
          path: page.path,
          cssSelectors: [".sz-aeo-answer", ".sz-aeo-faq", "h1"],
        }),
      ),
      ldJsonScript(faqPageJsonLd(page.faq)),
      ldJsonScript(
        breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: page.h1, path: page.path },
        ]),
      ),
    ],
  });
}

export function SeoKeywordLandingPage({ page }: { page: SeoKeywordLanding }) {
  return (
    <PageContainer>
      <p className="text-xs font-bold uppercase tracking-widest text-[#FF7A00]">
        SmartZone · smartzone.pk
      </p>
      <h1 className="mt-2 max-w-3xl text-3xl font-extrabold tracking-tight text-[#0B192C] sm:text-4xl">
        {page.h1}
      </h1>
      <p className="sz-aeo-answer mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
        {page.intro}
      </p>

      <div className="mt-6 flex flex-wrap gap-3">
        {page.productSearch ? (
          <Button className="bg-[#FF7A00] text-white hover:bg-[#E56E00]" asChild>
            <Link to="/products" search={page.productSearch}>
              {page.productCta} <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        ) : null}
        {page.secondaryTo ? (
          <Button variant="outline" asChild>
            <Link to={page.secondaryTo}>{page.secondaryLabel ?? "Learn more"}</Link>
          </Button>
        ) : null}
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {page.sections.map((section) => (
          <article
            key={section.id}
            id={section.id}
            className="scroll-mt-28 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <h2 className="text-lg font-bold text-[#0B192C]">{section.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{section.body}</p>
          </article>
        ))}
      </div>

      <section className="sz-aeo-faq mt-10 space-y-4" aria-label="FAQ">
        <h2 className="text-xl font-bold text-[#0B192C]">FAQ</h2>
        {page.faq.map((item) => (
          <div key={item.q} className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-sm font-bold text-[#0B192C]">{item.q}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.a}</p>
          </div>
        ))}
      </section>

      <p className="mt-8 text-sm text-slate-500">
        Related:{" "}
        {page.related.map((link, i) => (
          <span key={link.to}>
            {i > 0 ? " · " : null}
            <Link to={link.to} className="font-semibold text-[#0052B4] hover:underline">
              {link.label}
            </Link>
          </span>
        ))}
      </p>
    </PageContainer>
  );
}
