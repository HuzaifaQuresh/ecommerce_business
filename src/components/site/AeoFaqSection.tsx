import { BRAND_ENTITY } from "@/lib/geo-aeo";
import { HomeSectionBadge, HomeSectionHeader } from "@/components/site/HomeSectionHeader";

type FaqItem = { q: string; a: string };

/**
 * Visible, citeable Q&A for Google AI Overviews / Gemini / ChatGPT.
 * Answers stay fully expanded (not collapsed) so crawlers can quote them.
 */
export function AeoFaqSection({
  title = "About SmartZone",
  lead = BRAND_ENTITY.definition,
  items,
}: {
  title?: string;
  lead?: string;
  items: FaqItem[];
}) {
  if (!items.length) return null;

  return (
    <section
      className="mx-auto mt-12 max-w-7xl px-4 sm:px-6 sm:mt-14"
      aria-labelledby="sz-aeo-heading"
    >
      <HomeSectionHeader
        badge={<HomeSectionBadge>SmartZone Pakistan</HomeSectionBadge>}
        title={title}
        subtitle="Blue Area, Islamabad · COD nationwide"
        className="!px-0"
      />

      {/* Visually hidden id target for aria; title is rendered by HomeSectionHeader */}
      <h2 id="sz-aeo-heading" className="sr-only">
        {title}
      </h2>

      <p className="sz-aeo-answer mx-auto mt-1 max-w-2xl text-center text-sm leading-relaxed text-slate-600 sm:text-[15px]">
        {lead}
      </p>

      <dl className="sz-aeo-faq mx-auto mt-8 max-w-3xl divide-y divide-slate-200/80 border-y border-slate-200/80">
        {items.map((item) => (
          <div key={item.q} className="py-4 sm:py-5">
            <dt className="text-[13px] font-bold tracking-tight text-[#0B192C] sm:text-sm">
              {item.q}
            </dt>
            <dd className="mt-1.5 text-[13px] leading-relaxed text-slate-600 sm:text-sm">
              {item.a}
            </dd>
          </div>
        ))}
      </dl>

      <p className="mt-6 text-center text-[11px] leading-relaxed text-slate-400 sm:text-xs">
        <a
          href={BRAND_ENTITY.keyUrls[0]?.url}
          className="font-semibold text-[#0052B4] hover:underline"
        >
          {BRAND_ENTITY.domain}
        </a>
        <span className="mx-1.5 text-slate-300">·</span>
        {BRAND_ENTITY.address}
        <span className="mx-1.5 text-slate-300">·</span>
        <a href={`mailto:${BRAND_ENTITY.email}`} className="hover:text-[#0052B4] hover:underline">
          {BRAND_ENTITY.email}
        </a>
        <span className="mx-1.5 text-slate-300">·</span>
        <a
          href={`tel:${BRAND_ENTITY.phonePrimary.replace(/\s/g, "")}`}
          className="hover:text-[#0052B4] hover:underline"
        >
          {BRAND_ENTITY.phonePrimary}
        </a>
      </p>
    </section>
  );
}
