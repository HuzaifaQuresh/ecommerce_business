import { useQuery } from "@tanstack/react-query";
import { Info } from "lucide-react";
import { fetchRelatedProducts } from "@/api/products";
import { catalogRelatedKey } from "@/lib/catalog-version";
import { needsZigbeeGateway, pickZigbeeGateways } from "@/lib/zigbee-gateway";
import { ProductCard } from "./ProductCard";

/** "You'll also need a Zigbee gateway" — shown on Zigbee device pages (not on gateways). */
export function ZigbeeGatewayHint({
  product,
}: {
  product: { title?: string | null; category?: string | null };
}) {
  const show = needsZigbeeGateway(product);
  const { data } = useQuery({
    queryKey: [...catalogRelatedKey("Gateways", ""), "zigbee-hint"],
    queryFn: () => fetchRelatedProducts("Gateways", "", 24),
    enabled: show,
    staleTime: 5 * 60_000,
  });
  if (!show) return null;
  const gateways = pickZigbeeGateways(data ?? [], 4);
  if (!gateways.length) return null;

  return (
    <section className="mt-10 rounded-xl border border-blue-200 bg-[#F5FAFF] p-4 sm:p-5">
      <div className="mb-4 flex items-start gap-2.5">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#0052B4]" />
        <div>
          <h2 className="text-lg font-bold text-[#0B192C]">You'll also need a Zigbee gateway</h2>
          <p className="text-sm text-slate-600">
            Zigbee devices connect to your phone through a Zigbee gateway (hub). One gateway works
            for all your Zigbee sensors, switches and locks — skip this if you already have one.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {gateways.map((p) => (
          <ProductCard key={p.id} p={{ ...p, tags: p.tags ?? undefined }} />
        ))}
      </div>
    </section>
  );
}
