import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ExternalLink, Plus, Trash2 } from "lucide-react";
import { updateSiteSetting, SITE_SETTINGS_QUERY_KEY } from "@/api/settings";
import { CompactMerchImage } from "@/components/ui/CompactMerchImage";
import { SectionCard } from "@/components/site/PageLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import {
  PCB_PAGE_KEY,
  defaultPcbPage,
  emptyPcbFlowStep,
  emptyPcbReview,
  emptyPcbServiceCard,
  resolvePcbPage,
  type PcbCardAccent,
  type PcbPageConfig,
} from "@/lib/pcb-page";
import { toast } from "sonner";

const ACCENTS: PcbCardAccent[] = ["orange", "blue", "cyan", "navy"];

export function PcbPageEditor() {
  const qc = useQueryClient();
  const { data: settings, isLoading } = useSiteSettings();
  const [page, setPage] = useState<PcbPageConfig>(() => defaultPcbPage());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings) setPage(resolvePcbPage(settings));
  }, [settings]);

  const save = async () => {
    setSaving(true);
    try {
      const payload: PcbPageConfig = {
        ...page,
        hero_chips: page.hero_chips.map((item) => item.trim()).filter(Boolean),
        services: page.services.map((card) => ({
          ...card,
          title: card.title.trim(),
          desc: card.desc.trim(),
          image: card.image.trim(),
          tags: card.tags.map((tag) => tag.trim()).filter(Boolean),
        })),
        flow: page.flow.map((step) => ({
          title: step.title.trim(),
          desc: step.desc.trim(),
        })),
        reviews_title: page.reviews_title.trim(),
        reviews: page.reviews.map((rev) => ({
          ...rev,
          name: rev.name.trim(),
          role: rev.role.trim(),
          project: rev.project.trim(),
          comment: rev.comment.trim(),
          date: (rev.date ?? "Recent").trim(),
          rating: Number(rev.rating) || 5,
          verified: rev.verified !== false,
        })),
      };
      await updateSiteSetting(PCB_PAGE_KEY, payload);
      await qc.invalidateQueries({ queryKey: SITE_SETTINGS_QUERY_KEY });
      window.dispatchEvent(new Event("nexus-settings-update"));
      toast.success("PCB page saved — live on /pcb");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save PCB page");
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <SectionCard>
        <p className="text-sm text-muted-foreground">Loading PCB page settings…</p>
      </SectionCard>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Edit hero copy, service card images/tags, design flow, and contact blurb. Customer ZIP/RAR
          uploads appear under the Quotes tab.
        </p>
        <Button type="button" variant="outline" size="sm" asChild>
          <Link to="/pcb" target="_blank" rel="noopener noreferrer">
            <ExternalLink className="mr-2 h-4 w-4" />
            Preview live page
          </Link>
        </Button>
      </div>

      <SectionCard title="Hero">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label className="text-xs">Eyebrow</Label>
            <Input
              className="mt-1 h-9"
              value={page.hero_eyebrow}
              onChange={(e) => setPage((prev) => ({ ...prev, hero_eyebrow: e.target.value }))}
            />
          </div>
          <div>
            <Label className="text-xs">Title</Label>
            <Input
              className="mt-1 h-9"
              value={page.hero_title}
              onChange={(e) => setPage((prev) => ({ ...prev, hero_title: e.target.value }))}
            />
          </div>
          <div>
            <Label className="text-xs">Subtitle</Label>
            <Input
              className="mt-1 h-9"
              value={page.hero_subtitle}
              onChange={(e) => setPage((prev) => ({ ...prev, hero_subtitle: e.target.value }))}
            />
          </div>
          <div className="sm:col-span-2">
            <Label className="text-xs">Body</Label>
            <Textarea
              className="mt-1 min-h-[88px]"
              value={page.hero_body}
              onChange={(e) => setPage((prev) => ({ ...prev, hero_body: e.target.value }))}
            />
          </div>
          <div className="sm:col-span-2">
            <Label className="text-xs">Hero chips (comma-separated)</Label>
            <Input
              className="mt-1 h-9"
              value={page.hero_chips.join(", ")}
              onChange={(e) =>
                setPage((prev) => ({
                  ...prev,
                  hero_chips: e.target.value.split(",").map((item) => item.trim()),
                }))
              }
            />
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Service cards">
        <div className="mb-4">
          <Label className="text-xs">Section title</Label>
          <Input
            className="mt-1 h-9 max-w-md"
            value={page.services_title}
            onChange={(e) => setPage((prev) => ({ ...prev, services_title: e.target.value }))}
          />
        </div>
        <div className="space-y-4">
          {page.services.map((card, index) => (
            <div key={`svc-${index}`} className="space-y-3 rounded-lg border p-3 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-muted-foreground">Card {index + 1}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-8 text-destructive"
                  onClick={() =>
                    setPage((prev) => ({
                      ...prev,
                      services: prev.services.filter((_, i) => i !== index),
                    }))
                  }
                >
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                  Remove
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label className="text-xs">Title</Label>
                  <Input
                    className="mt-1 h-9"
                    value={card.title}
                    onChange={(e) =>
                      setPage((prev) => ({
                        ...prev,
                        services: prev.services.map((row, i) =>
                          i === index ? { ...row, title: e.target.value } : row,
                        ),
                      }))
                    }
                  />
                </div>
                <div>
                  <Label className="text-xs">Accent</Label>
                  <Select
                    value={card.accent}
                    onValueChange={(value) =>
                      setPage((prev) => ({
                        ...prev,
                        services: prev.services.map((row, i) =>
                          i === index ? { ...row, accent: value as PcbCardAccent } : row,
                        ),
                      }))
                    }
                  >
                    <SelectTrigger className="mt-1 h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ACCENTS.map((accent) => (
                        <SelectItem key={accent} value={accent}>
                          {accent}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <Label className="text-xs">Description</Label>
                  <Textarea
                    className="mt-1 min-h-[72px]"
                    value={card.desc}
                    onChange={(e) =>
                      setPage((prev) => ({
                        ...prev,
                        services: prev.services.map((row, i) =>
                          i === index ? { ...row, desc: e.target.value } : row,
                        ),
                      }))
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label className="text-xs">Tags (comma-separated)</Label>
                  <Input
                    className="mt-1 h-9"
                    value={card.tags.join(", ")}
                    onChange={(e) =>
                      setPage((prev) => ({
                        ...prev,
                        services: prev.services.map((row, i) =>
                          i === index
                            ? {
                                ...row,
                                tags: e.target.value.split(",").map((item) => item.trim()),
                              }
                            : row,
                        ),
                      }))
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label className="text-xs mb-2 block">Card image</Label>
                  <CompactMerchImage
                    wide
                    size={88}
                    maxWidth={1600}
                    maxHeight={900}
                    value={card.image}
                    onChange={(next) =>
                      setPage((prev) => ({
                        ...prev,
                        services: prev.services.map((row, i) =>
                          i === index ? { ...row, image: next } : row,
                        ),
                      }))
                    }
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() =>
            setPage((prev) => ({ ...prev, services: [...prev.services, emptyPcbServiceCard()] }))
          }
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Add service card
        </Button>
      </SectionCard>

      <SectionCard title="Design flow">
        <div className="mb-4">
          <Label className="text-xs">Section title</Label>
          <Input
            className="mt-1 h-9 max-w-md"
            value={page.flow_title}
            onChange={(e) => setPage((prev) => ({ ...prev, flow_title: e.target.value }))}
          />
        </div>
        <div className="space-y-3">
          {page.flow.map((step, index) => (
            <div key={`flow-${index}`} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[1fr_1fr_auto]">
              <div>
                <Label className="text-xs">Step {index + 1} title</Label>
                <Input
                  className="mt-1 h-9"
                  value={step.title}
                  onChange={(e) =>
                    setPage((prev) => ({
                      ...prev,
                      flow: prev.flow.map((row, i) =>
                        i === index ? { ...row, title: e.target.value } : row,
                      ),
                    }))
                  }
                />
              </div>
              <div>
                <Label className="text-xs">Description</Label>
                <Input
                  className="mt-1 h-9"
                  value={step.desc}
                  onChange={(e) =>
                    setPage((prev) => ({
                      ...prev,
                      flow: prev.flow.map((row, i) =>
                        i === index ? { ...row, desc: e.target.value } : row,
                      ),
                    }))
                  }
                />
              </div>
              <div className="flex items-end">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-9 text-destructive"
                  onClick={() =>
                    setPage((prev) => ({
                      ...prev,
                      flow: prev.flow.filter((_, i) => i !== index),
                    }))
                  }
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => setPage((prev) => ({ ...prev, flow: [...prev.flow, emptyPcbFlowStep()] }))}
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Add flow step
        </Button>
      </SectionCard>

      <SectionCard title="Client reviews & testimonials">
        <div className="mb-4">
          <Label className="text-xs">Section title</Label>
          <Input
            className="mt-1 h-9 max-w-md"
            value={page.reviews_title}
            onChange={(e) => setPage((prev) => ({ ...prev, reviews_title: e.target.value }))}
          />
        </div>
        <div className="space-y-4">
          {page.reviews.map((rev, index) => (
            <div key={`rev-${index}`} className="grid gap-3 rounded-xl border p-4 bg-muted/10">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <Label className="text-xs">Client name</Label>
                  <Input
                    className="mt-1 h-9"
                    value={rev.name}
                    onChange={(e) =>
                      setPage((prev) => ({
                        ...prev,
                        reviews: prev.reviews.map((r, i) =>
                          i === index ? { ...r, name: e.target.value } : r,
                        ),
                      }))
                    }
                  />
                </div>
                <div>
                  <Label className="text-xs">Role / Company / City</Label>
                  <Input
                    className="mt-1 h-9"
                    value={rev.role}
                    onChange={(e) =>
                      setPage((prev) => ({
                        ...prev,
                        reviews: prev.reviews.map((r, i) =>
                          i === index ? { ...r, role: e.target.value } : r,
                        ),
                      }))
                    }
                  />
                </div>
                <div>
                  <Label className="text-xs">Project title</Label>
                  <Input
                    className="mt-1 h-9"
                    value={rev.project}
                    onChange={(e) =>
                      setPage((prev) => ({
                        ...prev,
                        reviews: prev.reviews.map((r, i) =>
                          i === index ? { ...r, project: e.target.value } : r,
                        ),
                      }))
                    }
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-[140px_1fr_auto] items-start">
                <div>
                  <Label className="text-xs">Rating (stars)</Label>
                  <Select
                    value={String(rev.rating || 5)}
                    onValueChange={(val) =>
                      setPage((prev) => ({
                        ...prev,
                        reviews: prev.reviews.map((r, i) =>
                          i === index ? { ...r, rating: Number(val) } : r,
                        ),
                      }))
                    }
                  >
                    <SelectTrigger className="mt-1 h-9">
                      <SelectValue placeholder="Rating" />
                    </SelectTrigger>
                    <SelectContent>
                      {[5, 4, 3, 2, 1].map((n) => (
                        <SelectItem key={n} value={String(n)}>
                          {n} stars
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs">Review comment</Label>
                  <Textarea
                    className="mt-1 min-h-[72px]"
                    value={rev.comment}
                    onChange={(e) =>
                      setPage((prev) => ({
                        ...prev,
                        reviews: prev.reviews.map((r, i) =>
                          i === index ? { ...r, comment: e.target.value } : r,
                        ),
                      }))
                    }
                  />
                </div>

                <div className="flex sm:flex-col justify-end pt-5">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-9 text-destructive"
                    onClick={() =>
                      setPage((prev) => ({
                        ...prev,
                        reviews: prev.reviews.filter((_, i) => i !== index),
                      }))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => setPage((prev) => ({ ...prev, reviews: [...prev.reviews, emptyPcbReview()] }))}
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Add client review
        </Button>
      </SectionCard>

      <SectionCard title="Contact card">
        <Label className="text-xs">Blurb (left column on quote section)</Label>
        <Textarea
          className="mt-1 min-h-[88px]"
          value={page.contact_blurb}
          onChange={(e) => setPage((prev) => ({ ...prev, contact_blurb: e.target.value }))}
        />
        <p className="mt-2 text-xs text-muted-foreground">
          Email, phone, and address come from Admin → Settings (storefront contact).
        </p>
      </SectionCard>

      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => void save()} disabled={saving}>
          {saving ? "Saving…" : "Save PCB page"}
        </Button>
        <Button type="button" variant="outline" onClick={() => setPage(defaultPcbPage())}>
          Reset to defaults
        </Button>
      </div>
    </div>
  );
}
