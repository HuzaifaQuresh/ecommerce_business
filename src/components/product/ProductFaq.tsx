import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type { ProductFaqItem } from "@/lib/product-editorial";

export function ProductFaq({
  heading,
  intro,
  items,
}: {
  heading: string;
  intro?: string;
  items: ProductFaqItem[];
}) {
  const faqs = items.filter((f) => f.question.trim() && f.answer.trim());
  if (!faqs.length) return null;
  return (
    <section id="faq" className="mt-12 rounded-xl border bg-card p-4 sm:p-6 scroll-mt-24">
      <h2 className="text-xl sm:text-2xl font-bold text-[#0B192C] dark:text-foreground">
        {heading || "Frequently asked questions"}
      </h2>
      {intro ? <p className="mt-2 text-sm text-muted-foreground">{intro}</p> : null}
      <Accordion type="single" collapsible className="mt-4">
        {faqs.map((faq, i) => (
          <AccordionItem key={i} value={`faq-${i}`}>
            <AccordionTrigger className="text-left text-base font-semibold">
              {faq.question}
            </AccordionTrigger>
            <AccordionContent className="whitespace-pre-line text-muted-foreground leading-relaxed">
              {faq.answer}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
