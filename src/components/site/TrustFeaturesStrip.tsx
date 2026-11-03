import { Truck, Banknote, ShieldCheck, Headphones, Zap } from "lucide-react";

const FEATURES = [
  {
    icon: Truck,
    color: "text-[#0052B4] bg-[#0052B4]/10",
    title: "Nationwide Delivery",
    desc: "TCS, Leopard & PostEx across 200+ cities in Pakistan",
  },
  {
    icon: Banknote,
    color: "text-emerald-600 bg-emerald-50",
    title: "Cash on Delivery (COD)",
    desc: "Order with confidence, pay when delivered to your door",
  },
  {
    icon: ShieldCheck,
    color: "text-amber-600 bg-amber-50",
    title: "7-Day Testing Warranty",
    desc: "100% replacement guarantee on hardware defects",
  },
  {
    icon: Headphones,
    color: "text-indigo-600 bg-indigo-50",
    title: "Engineer Support",
    desc: "Direct setup & technical help via WhatsApp or phone",
  },
];

export function TrustFeaturesStrip() {
  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 mt-4 sm:mt-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 sm:p-5 shadow-sm">
        {FEATURES.map((f, i) => {
          const Icon = f.icon;
          return (
            <div
              key={i}
              className="flex items-start gap-3 p-2 rounded-xl transition hover:bg-slate-50"
            >
              <div
                className={`flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl ${f.color}`}
              >
                <Icon className="h-5 w-5 sm:h-5.5 sm:w-5.5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs sm:text-sm font-bold text-[#0B192C] leading-snug">
                  {f.title}
                </h4>
                <p className="mt-0.5 text-[11px] sm:text-xs text-slate-500 leading-normal line-clamp-2">
                  {f.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
